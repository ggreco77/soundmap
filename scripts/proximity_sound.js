// Proximity sonification ("sonar") with stereo direction for the GW Soundmap.
//
// Outside the selected sky localisations a short beep guides the user: the closer the cursor is to the
// nearest selected region, the faster and higher the beeps; they come from the left or right speaker
// according to where that region lies on screen (centre = straight ahead). Inside a region the beeps stop
// and the usual chord + audio file take over.
//
// Distance: Aladin Lite has no "distance to a MOC" API, only MOC.contains(), so the distance is measured
// to the centres of the MOC's HEALPix cells (standard nested-scheme formula), minus the cell half-size.
// Screen direction: aladin.world2pix(). Sound: Tone.js (Synth -> Panner).
//
// Usage: const prox = new ProximitySound(aladin);
//        prox.addRegion(id, mocJson, label);
//        prox.update(ra, dec, cursorX, cursorY, visibleIds, inside);   // on every cursor move
//        prox.silence();   prox.enabled = false;
function ProximitySound(aladin, options) {
  options = options || {};
  const IDLE_MS = options.idleMs || 1500;      // keep beeping this long after the cursor stops
  const onStatus = options.onStatus || function () {};
  const DEG = Math.PI / 180;

  const regions = new Map();   // id -> {label, x[], y[], z[] (cell centres), r[] (cell half-size, rad)}
  const panner = new Tone.Panner(0).toDestination();
  const beep = new Tone.Synth({
    oscillator: {type: 'sine'},
    envelope: {attack: 0.005, decay: 0.09, sustain: 0, release: 0.05},
    volume: -14
  }).connect(panner);

  let target = null;           // {distance (0..1 of the range), pan (-1..1)} or null = no beeps
  let lastUpdate = 0, timer = null;
  this.enabled = true;

  // ---------------------------------------------------------------- HEALPix cell centres (nested)
  const JRLL = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4], JPLL = [1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7];
  function compressBits(v) { let r = 0; for (let i = 0; i < 15; i++) r |= ((v >>> (2 * i)) & 1) << i; return r; }
  // centre of nested cell ipix at the given order, as a unit vector (HEALPix pix2loc)
  function cellCentre(order, ipix) {
    const npface = Math.pow(4, order), nside = Math.pow(2, order);
    const face = Math.floor(ipix / npface), p = ipix - face * npface;
    const x = (compressBits(p) + 0.5) / nside, y = (compressBits(p >>> 1) + 0.5) / nside;
    const jr = JRLL[face] - x - y;
    let nr, z, st;
    if (jr < 1) { nr = jr; const t = nr * nr / 3; z = 1 - t; st = Math.sqrt(t * (2 - t)); }
    else if (jr > 3) { nr = 4 - jr; const t = nr * nr / 3; z = t - 1; st = Math.sqrt(t * (2 - t)); }
    else { nr = 1; z = (2 - jr) * 2 / 3; st = Math.sqrt((1 - z) * (1 + z)); }
    let tmp = JPLL[face] * nr + x - y;
    if (tmp < 0) tmp += 8;
    if (tmp >= 8) tmp -= 8;
    const phi = (Math.PI / 4) * tmp / nr;
    return [st * Math.cos(phi), st * Math.sin(phi), z];
  }

  this.addRegion = function (id, moc, label) {
    const x = [], y = [], z = [], r = [];
    for (const o of Object.keys(moc)) {
      const halfSize = 0.5 * Math.sqrt(4 * Math.PI / (12 * Math.pow(4, Number(o))));   // rad
      for (const ipix of moc[o]) {
        const v = cellCentre(Number(o), ipix);
        x.push(v[0]); y.push(v[1]); z.push(v[2]); r.push(halfSize);
      }
    }
    regions.set(id, {label: label, x: x, y: y, z: z, r: r});
  };

  // Called on every cursor move. inside = the cursor is inside a selected region (no beeps there).
  this.update = function (ra, dec, cursorX, cursorY, visibleIds, inside) {
    if (!this.enabled || ra === null || ra === undefined || inside || !visibleIds.length) {
      target = null;
      onStatus('');
      return;
    }
    // nearest selected region (angular distance to its closest cell, minus the cell half-size)
    const cx = Math.cos(dec * DEG) * Math.cos(ra * DEG), cy = Math.cos(dec * DEG) * Math.sin(ra * DEG), cz = Math.sin(dec * DEG);
    let best = Infinity, bestId = null, bi = -1;
    for (const id of visibleIds) {
      const g = regions.get(id);
      if (!g) continue;
      for (let i = 0; i < g.x.length; i++) {
        const d = Math.acos(Math.max(-1, Math.min(1, cx * g.x[i] + cy * g.y[i] + cz * g.z[i]))) - g.r[i];
        if (d < best) { best = d; bestId = id; bi = i; }
      }
    }
    if (bestId === null) { target = null; return; }
    // range of the sonar: half the field of view, at most 90 degrees
    const range = Math.min(90, aladin.getFov()[0] / 2) * DEG;
    const distance = Math.max(0, best) / range;
    if (distance >= 1) { target = null; onStatus(''); return; }
    // stereo: where the nearest cell is on screen, relative to the cursor
    const g = regions.get(bestId);
    const tra = Math.atan2(g.y[bi], g.x[bi]) / DEG, tdec = Math.asin(g.z[bi]) / DEG;
    let px = null;
    try { px = aladin.world2pix(tra < 0 ? tra + 360 : tra, tdec); } catch (e) {}
    const width = aladin.getSize ? aladin.getSize()[0] : 600;
    const dx = px ? px[0] - cursorX : 0, dy = px ? px[1] - cursorY : 0;
    const pan = Math.max(-1, Math.min(1, dx / (width / 3)));
    target = {distance: distance, pan: pan};
    lastUpdate = performance.now();
    const where = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'to the left' : 'to the right') : (dy < 0 ? 'above' : 'below');
    onStatus(g.label + ': ' + Math.round(Math.max(0, best) / DEG) + '° ' + where);
    if (!timer) tick();
  };

  this.silence = function () { target = null; };

  // Beep loop: interval 90 ms (touching) .. 900 ms (edge of range); pitch 1200 Hz .. ~210 Hz.
  function tick() {
    timer = null;
    if (!target || performance.now() - lastUpdate > IDLE_MS) return;
    if (Tone.getContext().state === 'running') {
      panner.pan.rampTo(target.pan, 0.03);
      beep.triggerAttackRelease(1200 * Math.pow(2, -2.5 * target.distance), 0.08);
    }
    timer = setTimeout(tick, 90 + 810 * target.distance);
  }
}
