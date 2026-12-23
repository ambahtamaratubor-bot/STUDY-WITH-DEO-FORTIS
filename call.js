// Fortis call engine: our own code on the browser's built-in WebRTC.
// Every person connects directly to every other person.
(() => {
  const CFG = window.FORTIS_CONFIG;
  const SOURCES = ['microphone', 'camera', 'screen_share'];   // fixed send/receive slots
  const Source = { Microphone: 'microphone', Camera: 'camera', ScreenShare: 'screen_share' };
  const RoomEvent = Object.fromEntries(['ParticipantConnected', 'ParticipantDisconnected', 'Changed', 'DataReceived',
    'Reconnecting', 'Reconnected', 'Disconnected', 'AudioPlaybackStatusChanged', 'PeerFailed'].map(n => [n, n]));
  const enc = new TextEncoder(), dec = new TextDecoder();

  // Introductions go over a Supabase Realtime channel. Nothing is stored.
  async function supabaseSignal(roomName, onMessage) {
    const client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'fortis' } });
    const channel = client.channel(roomName, { config: { broadcast: { self: false } } });
    channel.on('broadcast', { event: 's' }, ({ payload }) => onMessage(payload));
    await new Promise((ok, no) => {
      const fail = () => no(new Error('Could not reach the class server. Check your internet and try again.'));
      const timer = setTimeout(fail, 12000);
      channel.subscribe(status => {
        if (status === 'SUBSCRIBED') { clearTimeout(timer); ok(); }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timer); fail(); }
      });
    });
    return { send: payload => channel.send({ type: 'broadcast', event: 's', payload }), close: () => client.removeChannel(channel) };
  }

  // Short-lived access to a relay, for networks that block direct calls. Without it the
  // call still tries to connect directly, exactly as before.
  async function relayServers() {
    try {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000);
      const r = await fetch(CFG.supabaseUrl + '/functions/v1/turn-credentials',
        { method: 'POST', headers: { apikey: CFG.supabaseKey }, signal: stop.signal });
      clearTimeout(timer);
      if (!r.ok) return null;
      const list = [].concat((await r.json()).iceServers || []);
      // Browsers refuse port 53, and waiting on it only slows the connection down.
      const servers = list.map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
      return servers.length ? servers : null;
    } catch { return null; }
  }

  class Room {
    constructor() {
      this.handlers = {}; this.peers = new Map(); this.remoteParticipants = new Map();
      this.canPlaybackAudio = true; this.elements = new Set(); this.closed = false;
    }
    on(event, fn) { (this.handlers[event] ||= []).push(fn); return this; }
    emit(event, ...args) { (this.handlers[event] || []).forEach(fn => fn(...args)); }

    wrap(media) {
      return {
        mediaStreamTrack: media,
        attach: el => { el.srcObject = new MediaStream([media]); this.elements.add(el); this.play(el); },
        detach: el => { el.srcObject = null; this.elements.delete(el); }
      };
    }
    play(el) {
      el.play?.().catch(err => {
        if (err.name === 'NotAllowedError' && el.tagName === 'AUDIO') { this.canPlaybackAudio = false; this.emit(RoomEvent.AudioPlaybackStatusChanged); }
      });
    }
    async startAudio() { this.canPlaybackAudio = true; this.elements.forEach(el => this.play(el)); }

    async connect(roomName, me) {
      this.localParticipant = this.makeLocal(me);
      this.ice = await relayServers();
      const signal = window.FortisSignal || supabaseSignal;
      this.signal = await signal(roomName, m => this.receive(m).catch(err => console.error('call', err)));
      this.say({ type: 'hello' });
      this.beat = setInterval(() => {
        this.say({ type: 'ping' });
        for (const [id, peer] of this.peers) if (Date.now() - peer.seen > 100000 && peer.pc.connectionState !== 'connected') this.drop(id);
      }, 30000);
      this.onHide = () => this.say({ type: 'bye' });
      addEventListener('pagehide', this.onHide);
      await new Promise(ok => setTimeout(ok, 2500));   // time for those already there to answer
    }
    say(message) { this.signal?.send({ ...message, from: this.localParticipant.identity, name: this.localParticipant.name }); }

    async receive(m) {
      const myId = this.localParticipant.identity;
      if (this.closed || !m || typeof m.from !== 'string' || m.from === myId || (m.to && m.to !== myId)) return;
      if (m.type === 'bye') return this.drop(m.from);
      let peer = this.peers.get(m.from);
      if (!peer) {
        if (this.peers.size >= CFG.maxPeople - 1) return;
        peer = this.addPeer(m.from, String(m.name || 'Guest').slice(0, 40));
        if (m.type === 'hello' || m.type === 'ping') this.say({ type: 'welcome', to: m.from });
        if (peer.offerer) await this.offer(peer);
      }
      peer.seen = Date.now();
      const pc = peer.pc;
      if (m.type === 'desc') {
        await pc.setRemoteDescription(m.desc);
        if (m.desc.type === 'offer') {
          pc.getTransceivers().forEach(t => { t.direction = 'sendrecv'; });
          await this.sendTracks(peer);
          await pc.setLocalDescription(await pc.createAnswer());
          this.say({ type: 'desc', to: peer.id, desc: pc.localDescription.toJSON() });
        }
        for (const c of peer.waiting.splice(0)) await pc.addIceCandidate(c);
      }
      if (m.type === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(m.candidate); else peer.waiting.push(m.candidate);
      }
    }

    addPeer(id, name) {
      const pc = new RTCPeerConnection({ iceServers: this.ice || CFG.iceServers });
      const peer = { id, pc, seen: Date.now(), since: Date.now(), waiting: [], on: {}, tracks: {}, failures: 0,
        offerer: this.localParticipant.identity > id, channel: pc.createDataChannel('fortis', { negotiated: true, id: 0 }) };
      peer.person = {
        identity: id, name, isSpeaking: false,
        getTrackPublication: source => {
          const track = peer.tracks[source];
          if (!track) return undefined;
          if (source === 'microphone') return { track, isMuted: !peer.on.microphone };
          return peer.on[source] ? { track, isMuted: false } : undefined;
        }
      };
      this.peers.set(id, peer);
      pc.onicecandidate = e => { if (e.candidate) this.say({ type: 'ice', to: id, candidate: e.candidate.toJSON() }); };
      pc.ontrack = e => {
        const source = SOURCES[pc.getTransceivers().indexOf(e.transceiver)];
        if (source) { peer.tracks[source] = this.wrap(e.track); this.emit(RoomEvent.Changed); }
      };
      pc.onconnectionstatechange = async () => {
        const state = pc.connectionState;
        if (state === 'disconnected') { peer.lost = true; this.emit(RoomEvent.Reconnecting); }
        if (state === 'connected' && peer.lost) { peer.lost = false; this.emit(RoomEvent.Reconnected); }
        if (state === 'failed') {
          if (++peer.failures > 2) { this.emit(RoomEvent.PeerFailed, peer.person); this.drop(id); }
          else if (peer.offerer) await this.offer(peer, true);
        }
      };
      peer.channel.onopen = () => {
        this.tell(peer, { k: 'meta', on: this.localState() });
        this.remoteParticipants.set(id, peer.person);
        this.emit(RoomEvent.ParticipantConnected, peer.person);
      };
      peer.channel.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.k === 'meta') { peer.on = m.on || {}; this.emit(RoomEvent.Changed); }
        if (m.k === 'app') this.emit(RoomEvent.DataReceived, enc.encode(m.d), peer.person);
      };
      return peer;
    }
    // People who have been found but are not connected yet, and the step each one is on.
    pending() {
      return [...this.peers.values()].filter(p => !this.remoteParticipants.has(p.id)).map(p => ({
        name: p.person.name,
        step: p.pc.remoteDescription ? p.pc.connectionState : 'exchanging details',
        seconds: Math.round((Date.now() - p.since) / 1000)
      }));
    }
    async offer(peer, restart) {
      const pc = peer.pc;
      if (!pc.getTransceivers().length) ['audio', 'video', 'video'].forEach(kind => pc.addTransceiver(kind, { direction: 'sendrecv' }));
      await this.sendTracks(peer);
      await pc.setLocalDescription(await pc.createOffer({ iceRestart: !!restart }));
      this.say({ type: 'desc', to: peer.id, desc: pc.localDescription.toJSON() });
    }
    async sendTracks(peer) {
      const slots = peer.pc.getTransceivers();
      for (let i = 0; i < slots.length; i++) {
        const source = SOURCES[i], media = this.localParticipant.pubs[source]?.track.mediaStreamTrack || null;
        const sender = slots[i].sender;
        await sender.replaceTrack(media);
        if (media && media.kind === 'video') {
          const p = sender.getParameters();
          if (p.encodings?.length) {   // keep upload small so several people fit
            const camera = source === 'camera', crowd = this.peers.size > 1;
            p.encodings[0].maxBitrate = camera ? (crowd ? 90000 : 180000) : 450000;
            p.encodings[0].maxFramerate = camera ? 15 : 8;
            await sender.setParameters(p).catch(() => {});
          }
        }
      }
    }
    tell(peer, message) { if (peer.channel.readyState === 'open') peer.channel.send(JSON.stringify(message)); }
    localState() { const p = this.localParticipant; return { microphone: p.isMicrophoneEnabled, camera: p.isCameraEnabled, screen_share: p.isScreenShareEnabled }; }
    async publishLocal() {
      for (const peer of this.peers.values()) {
        if (peer.pc.getTransceivers().length) await this.sendTracks(peer);
        this.tell(peer, { k: 'meta', on: this.localState() });
      }
      this.emit(RoomEvent.Changed);
    }

    makeLocal({ identity, name }) {
      const room = this, pubs = {};
      const set = (source, media) => { pubs[source] = { track: room.wrap(media), isMuted: false }; };
      const remove = (source, stop) => { if (pubs[source] && stop) pubs[source].track.mediaStreamTrack.stop(); delete pubs[source]; };
      const me = {
        identity, name, pubs, isSpeaking: false,
        getTrackPublication: source => pubs[source],
        get isMicrophoneEnabled() { return !!pubs.microphone && !pubs.microphone.isMuted; },
        get isCameraEnabled() { return !!pubs.camera; },
        get isScreenShareEnabled() { return !!pubs.screen_share; },
        async setMicrophoneEnabled(on) {
          if (on && !pubs.microphone) set('microphone', (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })).getAudioTracks()[0]);
          if (pubs.microphone) { pubs.microphone.isMuted = !on; pubs.microphone.track.mediaStreamTrack.enabled = on; }
          await room.publishLocal();
        },
        async setCameraEnabled(on) {
          if (on && !pubs.camera) set('camera', (await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' } })).getVideoTracks()[0]);
          if (!on) remove('camera', true);
          await room.publishLocal();
        },
        async setScreenShareEnabled(on) {
          if (on) {
            const media = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0];
            media.onended = () => { remove('screen_share'); room.publishLocal(); };
            set('screen_share', media);
          } else remove('screen_share', true);
          await room.publishLocal();
        },
        async publishTrack(media, { source }) { set(source, media); await room.publishLocal(); },
        async unpublishTrack(media, stop) {
          for (const source of Object.keys(pubs)) if (pubs[source].track.mediaStreamTrack === media) remove(source, stop);
          await room.publishLocal();
        },
        async publishData(bytes, { destinationIdentities } = {}) {
          const d = dec.decode(bytes);
          for (const peer of room.peers.values()) if (!destinationIdentities || destinationIdentities.includes(peer.id)) room.tell(peer, { k: 'app', d });
        }
      };
      return me;
    }

    drop(id) {
      const peer = this.peers.get(id);
      if (!peer) return;
      this.peers.delete(id);
      peer.channel.onopen = peer.channel.onmessage = peer.pc.onconnectionstatechange = null;
      peer.pc.close();
      if (this.remoteParticipants.delete(id)) this.emit(RoomEvent.ParticipantDisconnected, peer.person);
    }
    async disconnect() {
      if (this.closed) return;
      this.say({ type: 'bye' });
      this.closed = true; clearInterval(this.beat); removeEventListener('pagehide', this.onHide);
      await new Promise(ok => setTimeout(ok, 300));   // let last messages leave
      for (const id of [...this.peers.keys()]) this.drop(id);
      Object.values(this.localParticipant.pubs).forEach(p => p.track.mediaStreamTrack.stop());
      await this.signal?.close();
      this.emit(RoomEvent.Disconnected);
    }
  }
  window.FortisCall = { Room, RoomEvent, Track: { Source } };
})();
