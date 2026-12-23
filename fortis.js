(() => {
  const LK = window.FortisCall, CFG = window.FORTIS_CONFIG, Rec = window.FortisRecorder;
  const $ = id => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const hands = new Set();
  let room, role, roomName, started, tick, recorder, stoppedByHand = false, finishing = false, uploading = false;

  // Icon buttons keep their words as a tooltip and for screen readers.
  const label = (id, text, state) => {
    const b = $(id); b.dataset.tip = text; b.setAttribute('aria-label', text);
    for (const [name, on] of Object.entries(state || {})) b.classList.toggle(name, on);
  };

  // ---------- button names ----------
  // Tapping or pointing at an icon shows its name for a moment.
  const tip = Object.assign(document.createElement('div'), { id: 'tip', hidden: true });
  tip.setAttribute('aria-hidden', 'true'); $('call').append(tip);
  const REACTIONS = { '👍': 'Thumbs up', '👏': 'Applause', '❓': 'I have a question' };
  let tipTimer;
  function words(b, clicked) {
    if (clicked && (b.id === 'mic' || b.id === 'cam'))
      return (b.id === 'mic' ? 'Microphone ' : 'Camera ') + (b.classList.contains('off') ? 'on' : 'off');
    if (b.id === 'pen') return clicked ? (b.getAttribute('aria-pressed') === 'true' ? 'Pen off' : 'Pen on') : 'Pen';
    if (b.id === 'hand') return b.getAttribute('aria-pressed') === 'true' ? 'Lower hand' : 'Raise hand';
    if (b.title) { b.dataset.tip = b.title; b.removeAttribute('title'); }   // one label, not two
    return b.dataset.tip || REACTIONS[b.textContent];
  }
  function showTip(b, clicked) {
    const text = words(b, clicked); if (!text) return;
    clearTimeout(tipTimer); tip.textContent = text; tip.hidden = false;
    const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.top > h + 12 ? r.top - h - 8 : r.bottom + 8) + 'px';
    tipTimer = setTimeout(() => { tip.hidden = true; }, 1800);
  }
  const buttonOf = e => e.target.closest?.('button');
  $('call').addEventListener('click', e => { const b = buttonOf(e); if (b) showTip(b, true); }, true);
  $('call').addEventListener('pointerover', e => { const b = buttonOf(e); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) showTip(b); });
  $('call').addEventListener('pointerout', e => { const b = buttonOf(e); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) tip.hidden = true; });

  // ---------- join ----------
  const q = new URLSearchParams(location.hash.slice(1));
  $('room').value = q.get('room') || '';
  $('name').value = q.get('name') || localStorage.getItem('fortis-name') || '';
  // Links from the Deo Fortis site say who you are, so there is nothing to choose.
  const preset = ['tutor', 'student', 'team'].includes(q.get('role')) ? q.get('role') : null;
  const meeting = q.get('meet') === '1' || preset === 'team';
  if (preset) document.querySelector('fieldset').hidden = true;
  if (meeting) $('joinBtn').textContent = 'Join meeting';
  const Up = window.FortisUpload;
  let upTimer;
  // Finish any class upload that was cut off, then offer whatever is still only on this device.
  const showWaiting = () => Rec.pending().then(n => { if ($('recover')) $('recover').hidden = !n; });
  (Up ? Up.resume().catch(() => 0) : Promise.resolve(0)).then(showWaiting);
  $('recoverUpload').onclick = async () => {
    $('recoverUpload').disabled = true; $('recoverText').textContent = 'Uploading. Keep this page open…';
    if (Up) await Up.resume(15000);
    $('recoverUpload').disabled = false;
    $('recoverText').textContent = (Up && Up.problem()) ? 'Not uploaded: ' + Up.problem() : 'A recording on this device has not been uploaded yet.';
    showWaiting();
  };
  $('recoverSave').onclick = () => Rec.saveAll();

  // Show that something is happening while the room is being reached.
  function joining(on) {
    const b = $('joinBtn'), what = meeting ? 'meeting' : 'class';
    b.disabled = on; b.classList.toggle('busy', on);
    b.textContent = on ? 'Joining ' + what + '…' : 'Join ' + what;
  }

  $('joinForm').onsubmit = async e => {
    e.preventDefault();
    $('joinError').textContent = ''; joining(true);
    const name = $('name').value.trim();
    role = preset || document.querySelector('[name=role]:checked').value;
    roomName = $('room').value.trim().replace(/[^\w-]/g, '-');
    localStorage.setItem('fortis-name', name);
    try {
      const identity = role + '-' + Math.random().toString(36).slice(2, 9);
      ears ||= new (window.AudioContext || window.webkitAudioContext)();
      ears.resume().catch(() => {});
      room = new LK.Room();
      wire();
      await room.connect('fortis-' + roomName.toLowerCase(), { identity, name });
      if (room.remoteParticipants.size >= CFG.maxPeople) { await room.disconnect(); throw new Error('This class is full.'); }
      enterCall();
      autoRecord();   // recording starts as soon as the tutor or host is in, even alone
      try { await room.localParticipant.setMicrophoneEnabled(true); } catch { banner('Microphone blocked. Allow it in your browser, then press Mic.'); }
      try { await room.localParticipant.setCameraEnabled(true); } catch { banner('Camera blocked or missing. You can still talk and listen.'); }
      render();
    } catch (err) {
      $('joinError').textContent = err.message || 'Could not join.';
      joining(false);
    }
  };

  function enterCall() {
    $('join').hidden = true; $('call').hidden = false;
    $('roomLabel').textContent = 'Room ' + roomName;
    $('endAll').hidden = role !== 'tutor';
    $('screen').hidden = !navigator.mediaDevices?.getDisplayMedia;
    started = Date.now();
    setInterval(listen, 100);
    showStatus(); setInterval(showStatus, 1000);
    tick = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      $('timer').textContent = [s / 3600, s / 60 % 60, s % 60].map(Math.floor).filter((v, i) => i || v).map(v => String(v).padStart(2, '0')).join(':');
    }, 1000);
  }

  // ---------- connection status ----------
  // Says whether others have been found, and whether the connection to them is working.
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:20;width:max-content;max-width:90vw;' +
    'padding:8px 14px;border-radius:10px;background:#000c;color:#fff;font-size:14px;text-align:center;white-space:pre-line;pointer-events:none';
  status.hidden = true;
  $('call').append(status);
  function showStatus() {
    if (!room || finishing) return;
    const waiting = room.pending();
    const lines = waiting.map(p => 'Connecting to ' + p.name + '… (' + p.step + ', ' + p.seconds + 's)');
    if (waiting.length && !room.ice) lines.push('Relay not available');
    if (!waiting.length && !room.remoteParticipants.size) lines.push('Nobody else found in this room yet');
    status.textContent = lines.join('\n');
    status.hidden = !lines.length;
  }

  // ---------- room events ----------
  function wire() {
    const E = LK.RoomEvent;
    room.on(E.Changed, render);
    room.on(E.PeerFailed, p => banner('Could not connect to ' + p.name + '. One of your networks may be blocking direct calls. Try another network.', true));
    room.on(E.ParticipantConnected, p => { banner(p.name + ' joined'); if (hands.has(room.localParticipant.identity)) send({ t: 'hand', up: true }); if (recorder?.active) send({ t: 'rec', on: true }); render(); });
    room.on(E.ParticipantDisconnected, p => {
      hands.delete(p.identity); banner(p.name + ' left');
      // The recording lives on the tutor's device, so it ends if no tutor is left.
      if (role !== 'tutor' && ![...room.remoteParticipants.keys()].some(id => id.startsWith('tutor-'))) showRec(false);
      render();
    });
    room.on(E.Reconnecting, () => banner('Connection lost. Reconnecting…', true));
    room.on(E.Reconnected, () => banner('Reconnected'));
    room.on(E.Disconnected, () => { if (!finishing && !$('call').hidden) finish('You were disconnected from the class.'); });
    room.on(E.AudioPlaybackStatusChanged, () => { if (!room.canPlaybackAudio) banner('Tap anywhere to hear the class', true); });
    document.body.addEventListener('click', () => { if (room && !room.canPlaybackAudio) room.startAudio(); });
    room.on(E.DataReceived, (bytes, p) => {
      if (!p) return;
      let m; try { m = JSON.parse(dec.decode(bytes)); } catch { return; }
      const host = p.identity.startsWith('tutor-');
      if (m.t === 'chat') addMessage(p.name, String(m.text).slice(0, 1000));
      if (m.t === 'hand') { m.up ? hands.add(p.identity) : hands.delete(p.identity); if (m.up) banner(p.name + ' raised a hand'); render(); }
      if (m.t === 'react') float(String(m.e).slice(0, 4));
      if (host && m.t === 'rec') showRec(!!m.on);
      if (host && m.t === 'mute') { room.localParticipant.setMicrophoneEnabled(false); banner('The tutor muted you'); }
      if (host && m.t === 'remove') finish('The tutor removed you from the class.');
      if (host && m.t === 'end') finish('The tutor ended the class.');
    });
  }
  function send(msg, to) {
    return room.localParticipant.publishData(enc.encode(JSON.stringify(msg)), { reliable: true, destinationIdentities: to ? [to] : undefined });
  }

  // ---------- tiles ----------
  const tiles = new Map();   // identity -> {el, video, audio}
  const everyone = () => room ? [room.localParticipant, ...room.remoteParticipants.values()] : [];
  const pub = (p, source) => p.getTrackPublication(source);
  const liveTrack = (p, source) => { const x = pub(p, source); return x && !x.isMuted && x.track ? x.track : null; };

  function setTrack(el, holder, track) {
    if (holder.track === track) return;
    if (holder.track) holder.track.detach(el);
    holder.track = track;
    if (track) { track.attach(el); el.play?.().catch(() => {}); }
  }

  function render() {
    if (!room || finishing || $('call').hidden) return;
    const me = room.localParticipant, seen = new Set();
    for (const p of everyone()) {
      seen.add(p.identity);
      let t = tiles.get(p.identity);
      if (!t) {
        const el = document.createElement('div');
        el.className = 'tile' + (p === me ? ' me' : '');
        el.innerHTML = '<span class="initial"></span><video autoplay playsinline muted></video><span class="label"></span><span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><div class="host"></div>';
        t = { el, v: el.querySelector('video'), a: document.createElement('audio'), vh: {}, ah: {} };
        if (role === 'tutor' && p !== me) for (const [label, type] of [['Mute', 'mute'], ['Remove', 'remove']]) {
          const b = document.createElement('button'); b.textContent = type === 'mute' ? '🔇' : '✕'; b.title = label; b.setAttribute('aria-label', label + ' ' + p.name);
          b.onclick = () => { if (type === 'mute' || confirm('Remove ' + p.name + '?')) send({ t: type }, p.identity); };
          el.querySelector('.host').append(b);
        }
        $('grid').append(el); tiles.set(p.identity, t);
      }
      const video = liveTrack(p, LK.Track.Source.Camera);
      setTrack(t.v, t.vh, video); t.v.hidden = !video;
      if (p !== me) setTrack(t.a, t.ah, pub(p, LK.Track.Source.Microphone)?.track || null);
      const mic = liveTrack(p, LK.Track.Source.Microphone);
      t.el.querySelector('.initial').textContent = (p.name || '?')[0].toUpperCase();
      t.el.querySelector('.label').textContent = (p.name || 'Guest') + (p === me ? ' (you)' : '') +
        (p.identity.startsWith('tutor-') ? (meeting ? ' · Host' : ' · Tutor') : '') + (mic ? '' : ' 🔇') + (hands.has(p.identity) ? ' ✋' : '');
      t.el.querySelector('.meter').hidden = !mic;
    }
    for (const [id, t] of tiles) if (!seen.has(id)) { setTrack(t.v, t.vh, null); setTrack(t.a, t.ah, null); t.el.remove(); tiles.delete(id); }
    renderShare();
    const micOn = me.isMicrophoneEnabled, camOn = me.isCameraEnabled, sharing = me.isScreenShareEnabled && !boardTrack;
    label('mic', micOn ? 'Mute microphone' : 'Unmute microphone', { off: !micOn });
    label('cam', camOn ? 'Turn camera off' : 'Turn camera on', { off: !camOn });
    label('screen', sharing ? 'Stop screen sharing' : 'Share screen', { on: sharing });
    autoRecord();
  }

  const shareVideo = Object.assign(document.createElement('video'), { autoplay: true, playsInline: true, muted: true });
  const shareHolder = {};
  let sharer = null;
  function renderShare() {
    sharer = everyone().find(p => pub(p, LK.Track.Source.ScreenShare)?.track) || null;
    const track = sharer ? pub(sharer, LK.Track.Source.ScreenShare).track : null;
    setTrack(shareVideo, shareHolder, track);
    const mine = !$('boardWrap').hidden;
    if (!shareVideo.parentNode) $('shareView').append(shareVideo);
    $('shareView').hidden = !track || mine;
    $('stage').classList.toggle('sharing', !!track || mine);
  }

  // ---------- microphone movement ----------
  let ears;                       // made on the Join tap, so the browser lets it listen
  const meters = new Map();       // identity -> {track, source, analyser}
  const samples = new Uint8Array(512);
  function listen() {
    if (!room || finishing) return;
    if (ears.state === 'suspended') ears.resume().catch(() => {});
    for (const p of everyone()) {
      const t = tiles.get(p.identity); if (!t) continue;
      const track = liveTrack(p, LK.Track.Source.Microphone)?.mediaStreamTrack || null;
      let m = meters.get(p.identity);
      if (m && m.track !== track) { m.source.disconnect(); meters.delete(p.identity); m = null; }
      if (!m && track) {
        const source = ears.createMediaStreamSource(new MediaStream([track])), analyser = ears.createAnalyser();
        analyser.fftSize = 512; source.connect(analyser);
        meters.set(p.identity, m = { track, source, analyser });
      }
      let level = 0;
      if (m) {
        m.analyser.getByteTimeDomainData(samples);
        level = Math.min(1, Math.sqrt(samples.reduce((a, v) => a + (v - 128) ** 2, 0) / samples.length) / 24);
      }
      t.el.style.setProperty('--lvl', level.toFixed(2));
      t.el.classList.toggle('speaking', level > 0.12);
      if (p === room.localParticipant) $('mic').style.setProperty('--lvl', level.toFixed(2));
    }
  }

  // ---------- recording (tutor's device only) ----------
  function scene() {
    let share = null;
    if (!$('boardWrap').hidden) share = boardMirror;
    else if (sharer && shareVideo.videoWidth) share = shareVideo;
    return {
      share,
      people: everyone().map(p => {
        const t = tiles.get(p.identity);
        return {
          name: p.name || 'Guest',
          video: t && !t.v.hidden ? t.v : null,
          audio: liveTrack(p, LK.Track.Source.Microphone)?.mediaStreamTrack || null
        };
      })
    };
  }
  let recBusy = false;
  async function autoRecord() {
    if (role !== 'tutor' || !room) return;
    $('recBtn').hidden = !meeting;   // classes cannot be stopped; only team meetings can
    if (!recorder?.active && !stoppedByHand && !recBusy && !finishing) await startRecording();
    const on = !!recorder?.active;
    label('recBtn', on ? 'Stop recording' : 'Start recording', { recording: on });
  }
  async function startRecording() {
    if (!Rec.supported()) return banner('This browser cannot record. Update it or use another device.', true);
    recBusy = true;
    try {
      recorder = new Rec(scene);
      await recorder.start('Room ' + roomName);
      const id = recorder.id;
      clearInterval(upTimer);
      if (Up) upTimer = setInterval(() => Up.push(id, false).then(() => { if (Up.problem()) banner('Recording is not uploading: ' + Up.problem() + '. It is being kept on this device.'); }), 30000);
      showRec(true); send({ t: 'rec', on: true });
      if (Up && !(await Up.signedIn())) banner('Sign in on the Deo Fortis site on this device, or the recording cannot upload.');
    } catch (err) {
      console.error(err); banner('Recording failed to start: ' + err.message, true);
      // A class has no record button, so try again by itself.
      if (meeting) stoppedByHand = true; else setTimeout(autoRecord, 10000);
    }
    recBusy = false;
  }
  function showRec(on) { if (!$('rec')) return; $('rec').hidden = !on; }
  async function stopRecording() {
    if (!recorder?.active) return;
    clearInterval(upTimer);
    await recorder.stop(); showRec(false); send({ t: 'rec', on: false })?.catch?.(() => {});
    // Every class and meeting goes to the site. If that fails it stays in this browser and is tried again.
    if (!(await Rec.pieces(recorder.id)).length) return true;   // nothing left to send
    return Up ? Up.push(recorder.id, true) : false;
  }
  $('recBtn').onclick = async () => {
    if (recorder?.active) { stoppedByHand = true; banner('Saving recording…', true); const ok = await stopRecording(); banner(ok ? 'Recording uploaded' : 'Not uploaded yet. It is kept in this browser and will be tried again.', !ok); }
    else { stoppedByHand = false; await startRecording(); }
    autoRecord();
  };

  // ---------- slides and whiteboard, sent as a video track ----------
  const board = $('board'), bg = board.getContext('2d');
  const boardMirror = document.createElement('video');
  boardMirror.muted = true; boardMirror.playsInline = true;
  let boardTrack = null, repaint, drawing = null, tool = 'pen';
  // The blank board and an opened file are kept side by side, each with its own ink.
  let view = 'board', picture = null, pdf = null, pageImage = null, pageScale = null, pageNo = 1, strokes = {}, renderSeq = 0;
  let texts = new Map(), found = [], foundAt = 0, searched = '', searchSeq = 0;
  const ink = document.createElement('canvas'); ink.width = board.width; ink.height = board.height;
  const ik = ink.getContext('2d');
  const inkKey = () => view === 'board' ? 'board' : pdf ? pageNo : 'picture';
  const setTool = t => { tool = t; $('pen').setAttribute('aria-pressed', t === 'pen'); $('eraser').setAttribute('aria-pressed', t === 'erase'); };

  function paint() {
    bg.fillStyle = '#fff'; bg.fillRect(0, 0, board.width, board.height);
    const img = view === 'file' ? (pdf ? pageImage : picture) : null;
    if (img) {
      const scale = Math.min(board.width / img.width, board.height / img.height);
      const left = (board.width - img.width * scale) / 2, top = (board.height - img.height * scale) / 2;
      bg.drawImage(img, left, top, img.width * scale, img.height * scale);
      if (pdf && searched) highlight(left, top, scale);
    }
    // Ink lives on its own layer, so the eraser rubs out ink and never the page under it.
    ik.clearRect(0, 0, ink.width, ink.height);
    ik.lineCap = 'round'; ik.lineJoin = 'round'; ik.strokeStyle = '#c0392b';
    for (const line of strokes[inkKey()] || []) {
      ik.globalCompositeOperation = line.erase ? 'destination-out' : 'source-over';
      ik.lineWidth = line.erase ? 40 : 4;
      ik.beginPath(); line.forEach(([x, y], i) => i ? ik.lineTo(x, y) : ik.moveTo(x, y)); if (line.length === 1) ik.lineTo(line[0][0] + 1, line[0][1]); ik.stroke();
    }
    bg.drawImage(ink, 0, 0);
    const reading = view === 'file' && !!pdf;
    $('pageNav').hidden = $('findForm').hidden = !reading;
    $('findBar').hidden = !reading || !$('findInfo').textContent;
    $('findPrev').hidden = $('findNext').hidden = found.length < 2;
    if (reading) { $('page').textContent = '/ ' + pdf.numPages; if (document.activeElement !== $('pageNo')) $('pageNo').value = pageNo; }
    $('toBoard').hidden = view !== 'file';
    $('toFile').hidden = view !== 'board' || !(pdf || picture);
  }
  // Yellow boxes over the words that were searched for, on the page being shown.
  function highlight(left, top, scale) {
    const text = texts.get(pageNo); if (!text || !pageScale) return;
    bg.fillStyle = 'rgba(255, 214, 0, .45)';
    for (const start of matches(text.all, searched)) {
      const end = start + searched.length;
      for (const p of text.parts) {
        const a = Math.max(start, p.from), z = Math.min(end, p.from + p.str.length); if (a >= z) continue;
        const [, , , d, x, y] = p.transform;
        // Letters differ in width, so measure the text instead of counting characters.
        ik.font = '20px sans-serif';
        const along = i => p.width * ik.measureText(p.str.slice(0, i)).width / (ik.measureText(p.str).width || 1);
        const [x1, y1] = pageScale.convertToViewportPoint(x + along(a - p.from), y - Math.abs(d) * .2);
        const [x2, y2] = pageScale.convertToViewportPoint(x + along(z - p.from), y + Math.abs(d) * .85);
        bg.fillRect(left + Math.min(x1, x2) * scale, top + Math.min(y1, y2) * scale, Math.abs(x2 - x1) * scale, Math.abs(y2 - y1) * scale);
      }
    }
  }
  function matches(all, word) { const out = []; for (let i = all.indexOf(word); i >= 0; i = all.indexOf(word, i + word.length)) out.push(i); return out; }
  async function pageText(doc, n) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    let all = ''; const parts = [];
    for (const it of items) {
      if (typeof it.str !== 'string') continue;
      parts.push({ from: all.length, str: it.str, width: it.width, transform: it.transform });
      all += it.str.toLowerCase().replace(/\s/g, ' ') + (it.hasEOL ? ' ' : '');
    }
    return { all, parts };
  }
  async function openBoard() {
    if (sharer && sharer !== room.localParticipant) return banner('Someone else is sharing');
    if (room.localParticipant.isScreenShareEnabled) await room.localParticipant.setScreenShareEnabled(false);
    $('boardWrap').hidden = false; paint();
    const stream = board.captureStream(8);
    boardTrack = stream.getVideoTracks()[0];
    boardMirror.srcObject = stream; boardMirror.play().catch(() => {});
    repaint = setInterval(paint, 250);   // keeps frames flowing for people who join late
    await room.localParticipant.publishTrack(boardTrack, { source: LK.Track.Source.ScreenShare, simulcast: false });
    render();
  }
  async function closeBoard() {
    if (!boardTrack) return;
    clearInterval(repaint);
    const t = boardTrack; boardTrack = null;
    $('boardWrap').hidden = true; boardMirror.srcObject = null;
    await room.localParticipant.unpublishTrack(t, true);
    render();
  }
  $('slides').onclick = () => boardTrack ? closeBoard() : openBoard();
  $('closeBoard').onclick = closeBoard;
  $('open').onclick = () => $('file').click();
  function clearSearch() { searchSeq++; found = []; foundAt = 0; searched = ''; $('findInfo').textContent = ''; }
  $('file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      let doc = null, image = null;
      if (f.type === 'application/pdf') {
        banner('Opening the PDF…', true);
        const lib = await import('./vendor/pdf.min.mjs');
        lib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';
        doc = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
      } else image = await createImageBitmap(f);
      clearSearch(); $('findText').value = ''; texts = new Map();
      pdf = doc; picture = image; pageImage = null; pageNo = 1; view = 'file';
      strokes = { board: strokes.board || [] };   // the whiteboard is left as it was
      $('banner').hidden = true;
      if (pdf) await showPage(); else paint();
    } catch (err) { console.error(err); banner('Could not open that file'); }
    e.target.value = '';
  };
  async function showPage() {
    const doc = pdf, n = pageNo, seq = ++renderSeq;
    pageImage = null; paint();
    const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(board.width / base.width, board.height / base.height) });
    const c = Object.assign(document.createElement('canvas'), { width: viewport.width, height: viewport.height });
    await page.render({ canvasContext: c.getContext('2d'), canvas: c, viewport }).promise;
    if (searched && !texts.has(n)) texts.set(n, await pageText(doc, n));
    if (seq !== renderSeq || doc !== pdf) return;   // a later page was asked for meanwhile
    pageImage = c; pageScale = viewport; paint();
  }
  function goTo(n) {
    if (!pdf) return;
    n = Math.min(pdf.numPages, Math.max(1, n || pageNo));
    $('pageNo').value = n;
    if (n !== pageNo) { pageNo = n; drawing = null; showPage(); }
  }
  $('prev').onclick = () => goTo(pageNo - 1);
  $('next').onclick = () => goTo(pageNo + 1);
  $('pageNo').onfocus = () => $('pageNo').select();
  $('pageNo').onchange = () => goTo(parseInt($('pageNo').value, 10));
  $('pageNo').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('pageNo').blur(); } };

  function showMatch(i) {
    foundAt = (i + found.length) % found.length;
    const hit = found[foundAt];
    $('findInfo').textContent = `Page ${hit.page} · ${hit.count} on this page · ${foundAt + 1} of ${found.length} pages`;
    if (pageNo === hit.page) paint(); else goTo(hit.page);
  }
  $('findPrev').onclick = () => showMatch(foundAt - 1);
  $('findNext').onclick = () => showMatch(foundAt + 1);
  $('findText').oninput = () => { if (!$('findText').value) { clearSearch(); paint(); } };
  $('findForm').onsubmit = async e => {
    e.preventDefault();
    const word = $('findText').value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!pdf || !word) return;
    if (word === searched && found.length) return showMatch(foundAt + 1);
    clearSearch(); searched = word; $('findText').blur();
    const doc = pdf, seq = searchSeq, from = pageNo;
    let anyText = false;
    for (let n = 1; n <= doc.numPages; n++) {
      if (!texts.has(n)) texts.set(n, await pageText(doc, n));
      if (seq !== searchSeq || doc !== pdf) return;
      const text = texts.get(n); if (text.all.trim()) anyText = true;
      const count = matches(text.all, word).length;
      if (count) found.push({ page: n, count });
      if (n % 10 === 0) { $('findInfo').textContent = `Searching page ${n} of ${doc.numPages}…`; paint(); }
    }
    if (!found.length) { $('findInfo').textContent = anyText ? `“${word}” was not found` : 'This PDF is scanned pictures, so it cannot be searched'; return paint(); }
    const next = found.findIndex(h => h.page >= from);   // start from where you are
    showMatch(next < 0 ? 0 : next);
  };

  $('toBoard').onclick = () => { view = 'board'; drawing = null; paint(); };
  $('toFile').onclick = () => { view = 'file'; drawing = null; paint(); };
  $('pen').onclick = () => setTool(tool === 'pen' ? null : 'pen');
  $('eraser').onclick = () => setTool(tool === 'erase' ? 'pen' : 'erase');
  $('wipe').onclick = () => { if ((strokes[inkKey()] || []).length && !confirm('Clear all the ink on this page?')) return; strokes[inkKey()] = []; paint(); };
  // The canvas is fitted inside its box, so allow for the empty margin around it.
  const point = e => {
    const r = board.getBoundingClientRect(), k = Math.min(r.width / board.width, r.height / board.height);
    return [(e.clientX - r.left - (r.width - board.width * k) / 2) / k, (e.clientY - r.top - (r.height - board.height * k) / 2) / k];
  };
  board.onpointerdown = e => { if (!tool) return; board.setPointerCapture(e.pointerId); drawing = [point(e)]; drawing.erase = tool === 'erase'; (strokes[inkKey()] ||= []).push(drawing); paint(); };
  board.onpointermove = e => { if (drawing) { drawing.push(point(e)); paint(); } };
  board.onpointerup = board.onpointercancel = () => { drawing = null; };

  // ---------- controls ----------
  const guard = fn => async () => { try { await fn(); } catch (err) { console.error(err); banner('That did not work: ' + err.message); } render(); };
  $('mic').onclick = guard(() => room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled));
  $('cam').onclick = guard(() => room.localParticipant.setCameraEnabled(!room.localParticipant.isCameraEnabled));
  $('screen').onclick = guard(async () => {
    const on = !!boardTrack || !room.localParticipant.isScreenShareEnabled;
    if (on && sharer && sharer !== room.localParticipant) return banner('Someone else is sharing');
    if (on) await closeBoard();
    await room.localParticipant.setScreenShareEnabled(on);
  });
  $('hand').onclick = () => {
    const id = room.localParticipant.identity, up = !hands.has(id);
    up ? hands.add(id) : hands.delete(id); $('hand').setAttribute('aria-pressed', up); send({ t: 'hand', up }); render();
  };
  document.querySelectorAll('.react').forEach(b => b.onclick = () => { float(b.textContent); send({ t: 'react', e: b.textContent }); });
  $('chatBtn').onclick = () => { $('chat').hidden = !$('chat').hidden; label('chatBtn', 'Chat', { unread: false }); };
  $('chatForm').onsubmit = e => {
    e.preventDefault(); const text = $('chatText').value.trim(); if (!text) return;
    send({ t: 'chat', text }); addMessage('You', text); $('chatText').value = '';
  };
  function addMessage(who, text) {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = who + ': '; li.append(b, text); $('messages').append(li); li.scrollIntoView();
    if ($('chat').hidden) label('chatBtn', 'Chat, new message', { unread: true });
  }
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('call').requestFullscreen?.();
  // The link is always shown, so it can be copied by hand if the browser blocks copying.
  $('invite').onclick = () => {
    $('inviteLink').value = location.href.split('#')[0] + '#' + new URLSearchParams({ room: roomName, role: meeting ? 'team' : 'student' });
    $('inviteNote').textContent = location.protocol === 'https:' ? '' :
      'DeoMeet is not on a website yet, so this link will not work on another device.';
    $('inviteShare').hidden = !navigator.share;
    $('inviteCopy').textContent = 'Copy';
    $('inviteBox').hidden = false;
    $('inviteLink').select();
  };
  $('inviteCopy').onclick = async () => {
    const field = $('inviteLink');
    field.focus(); field.select(); field.setSelectionRange(0, field.value.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}   // works at once on the selected text
    if (!ok) try { await navigator.clipboard.writeText(field.value); ok = true; } catch {}
    $('inviteCopy').textContent = ok ? 'Copied' : 'Press and hold the link to copy';
  };
  $('inviteShare').onclick = () => navigator.share({ title: 'DeoMeet class', url: $('inviteLink').value }).catch(() => {});
  $('inviteClose').onclick = () => { $('inviteBox').hidden = true; };
  $('leave').onclick = () => finish('You left the class.');
  $('endAll').onclick = async () => { if (!confirm('End the class for everyone?')) return; await send({ t: 'end' }); finish('Class ended.'); };

  let bannerTimer;
  $('banner').onclick = () => { $('banner').hidden = true; };   // tap a notice to clear it
  function banner(text, stay) { if (finishing) return; clearTimeout(bannerTimer); $('banner').textContent = text; $('banner').hidden = false; if (!stay) bannerTimer = setTimeout(() => { if ($('banner')) $('banner').hidden = true; }, 3500); }
  function float(e) { const s = document.createElement('span'); s.textContent = e; $('floats').append(s); setTimeout(() => s.remove(), 2500); }

  async function finish(message) {
    if (finishing) return; finishing = true;
    clearInterval(tick); clearInterval(repaint);
    const wasRecording = !!recorder?.active, id = recorder?.id;
    let uploaded = true;
    if (wasRecording) { $('banner').textContent = 'Uploading the recording. Keep this page open…'; $('banner').hidden = false; }
    uploading = wasRecording;
    try { if (wasRecording) uploaded = await stopRecording(); } catch (err) { console.error(err); uploaded = false; }
    uploading = false;
    try { await room.disconnect(); } catch {}
    document.body.innerHTML = '';
    const main = document.createElement('main'); main.id = 'join';
    const box = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button');
    p.textContent = message; b.textContent = 'Back to start'; b.onclick = () => location.reload();
    box.append(p);
    if (wasRecording) {
      const note = document.createElement('p');
      const good = 'The recording is uploaded.';
      note.textContent = uploaded ? good : 'The recording is NOT uploaded yet' + (Up?.problem() ? ': ' + Up.problem() : '') + '.';
      box.append(note);
      if (!uploaded) {
        const again = document.createElement('button'), copy = document.createElement('button');
        again.textContent = 'Try again'; copy.textContent = 'Save a copy';
        again.onclick = async () => {
          again.disabled = true; uploading = true;
          if (Up && await Up.push(id, true)) { note.textContent = good; again.remove(); copy.remove(); } else again.disabled = false;
          uploading = false;
        };
        copy.onclick = () => Rec.saveAll(id);
        box.append(again, ' ', copy, ' ');
      }
    }
    box.append(b); main.append(box); document.body.append(main);
  }
  addEventListener('beforeunload', e => { if (recorder?.active || uploading) { e.preventDefault(); e.returnValue = ''; } });
})();
