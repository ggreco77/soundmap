let audio = ""
let oldaudio = []
audio = new Audio()
let cur_x = 0
let cur_y = 0
let cur_n = 0
let refreshIntervalId = 0
let mocposold = -1;
let soundacctivate = false

// Look of the sky localisations (Aladin Lite MOC options): opacity of fill and border (0-1), border width in px.
const MOC_OPACITY = 0.4
const MOC_LINE_WIDTH = 2

// check if empty
function isEmpty(obj) { for(let key in obj) { if(obj.hasOwnProperty(key)) return false; } return true; }

// Shot the detection info.
function show_detection_info(id) {
  let x = document.getElementById('p_detection_' + id + '_info');
	if (x.className.indexOf("w3-show") == -1) {
    x.className += " w3-show";
  }
	else {
    x.className = x.className.replace(" w3-show", "");
		}
	}

function myCheck() {
  // Get the checkbox
  var checkBox = document.getElementById("myCheck");
  // Get the output text
  var text = document.getElementById("text");

  // If the checkbox is checked, display the output text
  if (checkBox.checked == true){
    text.style.display = "block";
  } else {
    text.style.display = "none";
  }
  soundacctivate = !soundacctivate
}


function checksound(aobj){
  pos = aobj.getRaDec()
  if(cur_n>3){ clearInterval(refreshIntervalId);refreshIntervalId=0;}
  if ( pos[0]-cur_x == 0 && pos[1]-cur_y == 0 ){
    cur_n++
  } else {
			cur_n=0;
		}
		pos = {ra: pos[0], dec: pos[1]}
		cur_x = pos.ra
		cur_y = pos.dec

    		if (jQuery.isEmptyObject(moc)) return;
    		//let c = new Coo(pos.ra, pos.dec);
    		let oldCursorInMOC = cursorInMOC;

    		cursorInMOC = false;
    		FIRST = true;
    		keyindex = "";
    		$.each( moc, function( key, value ) {
    			//alert( key + ": " + value );
    		  cursorInMOC = moc[key].contains(pos.ra, pos.dec) || cursorInMOC;
    		  if (cursorInMOC && FIRST == true){
    		  	keyindex = key;
    		  	FIRST = false;
    		  }
    		});
    		//cursorInMOC = moc.contains(pos.ra, pos.dec);
    		if (cursorInMOC && !oldCursorInMOC) {
    		  synth.triggerAttackRelease(["C3", "E3", "G3"], "4n");
    		  //new Audio('mp3/OutputFile.mp3').play()
    		}
    		else if (!cursorInMOC && oldCursorInMOC) {
    		  synth.triggerAttackRelease(["C3", "F3", "A3"], "4n");
    		}
	}

// Start up Aladin Lite
    let aladin;
    A.init.then(() => {
        aladin = A.aladin('#aladin-lite-div', {survey: 'CDS/P/DSS2/color', target: '180.00 0.00', fov: 360, projection: 'MOL', showLayersControl: false, showCooGridControl: true, fullScreen: false, cooFrame: 'ICRS', showReticle: true, showFrame: false});
        aladin.setProjection('MOL');
        // Aladin Lite 3.9 resizes its view to the map's real width only after the first layout, keeping the
        // pixel scale, so the initial full sky shrinks to about half. Once that resize is done, ask again for the full sky.
        const fullSkyOnce = new ResizeObserver(() => { fullSkyOnce.disconnect(); setTimeout(() => aladin.setFoV(360), 50); });
        fullSkyOnce.observe(document.getElementById('aladin-lite-div'));

        // Backgrounds
        $('input[name=survey]').change(function() {
                aladin.setImageSurvey($(this).val());
            });

	// MUSIC
    	let synth = new Tone.PolySynth({}, Tone.Synth).toDestination();
	// Browsers (iOS Safari above all) keep audio locked until a user gesture: resume Tone.js on taps/clicks.
	// Not a one-shot listener: iOS can suspend/interrupt the AudioContext again later (calls, other apps).
	// Safari/iOS also let an <audio> element play without a gesture (e.g. on mouse hover) only after it has
	// played once inside one: at the first tap/click, play a 50 ms silent clip on the shared element.
	const SILENCE = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
	let audioUnlocked = false;
	let unlockAudio = function() {
		if (Tone.getContext().state !== 'running') Tone.start();
		if (!audioUnlocked && audio.paused) {
			audioUnlocked = true;
			audio.src = SILENCE;
			audio.play().then(() => { if (audio.src === SILENCE) audio.pause(); })
			            .catch(e => { if (e.name === 'NotAllowedError') audioUnlocked = false; });
		}
	};
	['pointerup', 'touchend', 'click'].forEach(t => document.addEventListener(t, unlockAudio, {passive: true}));
	// iOS: play the sounds even when the ring/silent switch is on silent (Safari 16.4+, ignored elsewhere).
	if (navigator.audioSession) navigator.audioSession.type = 'playback';

	// Proximity sonar with stereo direction (scripts/proximity_sound.js): outside the selected regions,
	// beeps faster and higher the closer the nearest one is, from the side where it lies on screen.
	let proximity = new ProximitySound(aladin, {onStatus: text => $('#proximity_text').text(text)});
	proximity.enabled = $('#proximityCheck').prop('checked');
	$('#proximityCheck').on('change', function() {
		proximity.enabled = this.checked;
		if (!this.checked) { proximity.silence(); $('#proximity_text').text(''); }
	});

    	let cursorInMOC = false;
	soundacctivate = true;
	let moc = {};
	let mp3list = {};
	// END MUSIC

    // Get the skymap JSON.
	$.getJSON("skymap.json?v=" + Math.floor(Math.random() * 1001), function(data) {
		// Init.
		let event_catalogue = {};
		// Loop through each available event.
		$.each(data, function(event_name, event_dict) {
			// Init the table-text letiable.
			let table_text = '';
			let uris = '';
			let summary = '';
			// If table text has been added.
			if(event_dict['table_text'] != '') {
				// Re-set the table-text letiable.
				table_text = ' - ' + event_dict['table_text'];
			}
			// If a summary has been added.
			if(event_dict['summary'] != '') {
				// Add the link.
				uris = "<br><br><i class=\"fa fa-book\"></i> <b>Science Summary:</b><br>\n <a href=\"" + event_dict['summary'] + "\" class=\"link\" target=\"_blank\">The summary of the LVK scientific publication is available here</a>.";
			}
			// Append the event to the container table.
			$("#event_table_body").append("<tr>\n");
			$("#event_table_body").append("<td class=\"w3-border-right w3-" + event_dict['w3_colour'] + "\"><a class=\"link\" onclick=\"show_detection_info('" + event_name + "')\">" + event_dict['associated_event'] + table_text + "</a><p id=\"p_detection_" + event_name + "_info\" class=\"w3-hide\"><i class=\"fa fa-info-circle\"></i> " + event_dict['info'] + uris + "</p></td>\n");

			// If the MOC or footprints are available.
				$("#event_table_body").append("<td class=\"w3-center w3-border-right w3-" + event_dict['w3_colour'] + "\"><input name=\"layer\" class=\"checkbox-inline\" type=\"checkbox\" value=\"area_" + event_name + "_layer\" id=\"area_" + event_name + "_layer\" /></td>\n");

			  // Draw the canvas.
		    let drawFunction = function(source, canvasCtx, viewParams) {
		        canvasCtx.beginPath();
		        canvasCtx.arc(source.x, source.y, source.data['size'] * 2, 0, 2 * Math.PI, false);
		        canvasCtx.closePath();
		        canvasCtx.strokeStyle = '#c38';
		        canvasCtx.lineWidth = 3;
		        canvasCtx.globalAlpha = 0.7,
		        canvasCtx.stroke();
		        canvasCtx.globalAlpha = 0.9;
		        canvasCtx.globalAlpha = 1;

		        canvasCtx.font = 'small-caps bold 22px arial'
		        canvasCtx.fillStyle = event_dict['colour'];
		        canvasCtx.fillText(source.data['name'], source.x + xShift2, source.y -8);

		        canvasCtx.font = 'small-caps bold 20px arial'
		        canvasCtx.fillStyle = '#ffffff';
		        canvasCtx.fillText(source.data['otype'], source.x + 2 + xShift, source.y + 10);
		    };
			// Initialise.
			event_catalogue[event_name] = {};

		    // If MOC passed.
		    if(!$.isEmptyObject(event_dict['moc'])) {
			    // Add MOC.
			    // Aladin Lite v3 MOC options: transparent fill + outer border (perimeter), no HEALPix cell edges.
			    // MOCs load asynchronously and show()/hide() before a MOC is ready throws "MOC not found":
			    // once ready, each MOC takes the state of its checkbox.
			    let checkbox = '#area_' + event_name + '_layer';
			    event_catalogue[event_name]['layer'] = A.MOCFromJSON(event_dict['moc'], {
				    name: event_dict['name'],
				    color: event_dict['colour'],
				    fillColor: event_dict['colour'],
				    fill: true,
				    perimeter: true,
				    edge: false,
				    opacity: MOC_OPACITY,
				    lineWidth: MOC_LINE_WIDTH
			    }, function(m) { if ($(checkbox).prop('checked')) m.show(); else m.hide(); });
			    aladin.addMOC(event_catalogue[event_name]['layer']);
			    proximity.addRegion('area_' + event_name + '_layer', event_dict['moc'],
			                        $('<span>').html(event_dict['associated_event'] + table_text).text());
		    }

		     if(event_dict['mp3'] != '') {
			let tmpindex = 'area_' + event_name + '_layer'
        		mp3list[tmpindex]=event_dict['mp3'];
		     }
		});
		// Initialise the overlay letiable.
		let overlays = {};
		// Loop through the event catalogue.
		let numero=Object.keys(event_catalogue).length;
		let iii=0;
		$.each(event_catalogue, function(k, v) {
			iii = iii + 1;
		    // Overlay layers we wish to showcase
		    overlays['area_' + k + '_layer'] = v['layer'];

		});
	    // Change layers using check-boxes.
	    $('input[name=layer]').change(function() {
			// Get the index of changed input
			let index = $(this).val();
			// If the user has chosen to display the layer.
			if(this.checked) {
				// Show the layer (if still loading, it shows itself once ready).
				if (overlays[index].ready) overlays[index].show();
				moc[index]=overlays[index];
			}
			// Otherwise, if hiding.
			else {
				// Hide the layer (if still loading, it hides itself once ready).
				if (overlays[index].ready) overlays[index].hide();
				delete moc[index];
				if ($.isEmptyObject(moc)) { proximity.silence(); $('#proximity_text').text(''); }
			}
		});
	});

    // MUSIC
   let alreadymoc = new Array();
   let actualmoc
   aladin.on('mouseMove', function (pos) {
     playSoundAt(pos);
     sonar(pos, pos.x, pos.y);
   });
   // Touch screens have no hover: while the finger drags the map, the centre of the map (the reticle)
   // is the cursor, for the sonar and for entering/leaving the regions.
   let lastPointerType = 'mouse';
   document.getElementById('aladin-lite-div').addEventListener('pointerdown', e => { lastPointerType = e.pointerType; }, {passive: true});
   aladin.on('positionChanged', function (pos) {
     if (lastPointerType === 'mouse') return;   // with a mouse, the pointer itself is the cursor
     let size = aladin.getSize();
     playSoundAt(pos);
     sonar(pos, size[0] / 2, size[1] / 2);
   });
   function sonar(pos, x, y) {
     if (soundacctivate === false || jQuery.isEmptyObject(moc)) { proximity.silence(); return; }
     proximity.update(pos.ra, pos.dec, x, y, Object.keys(moc), cursorInMOC);
   }
   // Touch screens (Android, iOS) have no hover and dragging a finger pans the map: there a tap plays the
   // region under the finger. Aladin calls this synchronously from touchend/mouseup, i.e. inside the user
   // gesture that iOS requires before audio can start. A tap (or click) on a region always (re)plays it.
   let lastTap = {t: 0, x: 0, y: 0};
   aladin.on('click', function (pos) {
     if (pos.isDragging) return;   // end of a pan, not a tap
     // After a touchend the browser also sends a compatibility mouseup at the same spot: skip that duplicate.
     let now = Date.now();
     if (now - lastTap.t < 800 && Math.abs(pos.x - lastTap.x) < 10 && Math.abs(pos.y - lastTap.y) < 10) return;
     lastTap = {t: now, x: pos.x, y: pos.y};
     unlockAudio();
     actualmoc = undefined;
     alreadymoc = [];
     playSoundAt(pos);
   });

   function playSoundAt(pos) {
     if (soundacctivate === false ) return;
     if (jQuery.isEmptyObject(moc)) return;

     //let c = new Coo(pos.ra, pos.dec);
     let oldCursorInMOC = cursorInMOC;
     let inmoc = new Array();
     let keyindexarr = new Array();
     keyindex = ""
     let counter = 0
     let isInMoc = false
     let needsound = false

     $.each( moc, function( key, value ) {
       keyindexarr[counter] = key  // save the key
       // ra/dec are null outside the projection; a MOC still loading cannot be queried yet.
       isInMoc = pos.ra !== null && moc[key].ready === true && moc[key].contains(pos.ra, pos.dec)
       if ( isInMoc ) inmoc[inmoc.length] = counter
       counter = counter+1
     })

     if ( inmoc.length == 0){
     	cursorInMOC = false;
     }else if ( inmoc.length == 1 ){
     	cursorInMOC = true
	keyindex = keyindexarr[inmoc[0]]
	alreadymoc = []
	if ( actualmoc != inmoc[0] ) needsound = true
	actualmoc = inmoc[0]
     } else if ( inmoc.length > 0 && alreadymoc.length == 0 ){
	//first time we enter a moc, and more moc we select the first one
     	cursorInMOC = true
	for (let iii = 0; iii < inmoc.length; iii++) {
		if ( inmoc[iii] != actualmoc ){
			keyindex = keyindexarr[inmoc[iii]]
			actualmoc = inmoc[iii]
			alreadymoc = inmoc
			alreadymoc.shift
			needsound = true
			break
		}
	}
     }else if ( inmoc.length > 0 && alreadymoc.length > 0 ){
     	cursorInMOC = true
	let breakCheck = false
	let findCheck = false
	for (let iii = 0; iii < inmoc.length; iii++) {
		if ( inmoc[iii] == actualmoc ) continue
		for (let jjj = 0; jjj < alreadymoc.length; jjj++) {
			if ( inmoc[iii] == alreadymoc[jjj] ) {
				findCheck = true
				break
			}
		}
		if ( !findCheck ){
			// found moc I am not already in
			alreadymoc = inmoc
			keyindex = keyindexarr[inmoc[iii]]
			actualmoc = inmoc[iii]
			alreadymoc.splice(iii,1)
			needsound = true
			breakCheck=true;
			break
		}

		if ( breakCheck == true ) break

	}
     }
     if (cursorInMOC && (!oldCursorInMOC || needsound) ) {
       synth.triggerAttackRelease(["C3", "E3", "G3"], "5n");
       if ( audio !== "" && !(audio.duration !== audio.duration) ){
	audio.currentTime=audio.duration
	audio.volume=0
	audio.pause();
        //oldaudio.push(audio);
       }
       //audio = new Audio()
       //console.log(keyindex)
       audio.src = mp3list[keyindex]
       audio.volume=1
       audio.play().catch(() => {})   // e.g. missing mp3 file: no unhandled promise rejection
       needsound = false;
     }
     else if (!cursorInMOC && oldCursorInMOC) {
       synth.triggerAttackRelease(["C3", "F3", "A3"], "5n");
     }

   }

});
