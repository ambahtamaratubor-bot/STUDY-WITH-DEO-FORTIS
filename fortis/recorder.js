// Our own class recorder: draws the call onto a canvas, mixes all voices,
// and keeps each 10-second piece on this device until the file is saved.
(() => {
  const W = 960, H = 540, FPS = 10;
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('fortis-rec', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pieces', { autoIncrement: true });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  async function store(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('pieces', mode), out = fn(t.objectStore('pieces'));
      t.oncomplete = () => { d.close(); ok(out && out.result); };
      t.onerror = () => { d.close(); no(t.error); };
    });
  }

  function fit(g, v, x, y, w, h, cover) {
    const vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || !vh) return;
    const s = (cover ? Math.max : Math.min)(w / vw, h / vh), dw = vw * s, dh = vh * s;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); g.restore();
  }

  class Recorder {
    constructor(getScene) { this.getScene = getScene; this.sources = new Map(); this.active = false; }
    static supported() { return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream); }

    async start(title) {
      if (this.active) return;
      this.canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
      this.g = this.canvas.getContext('2d');
      this.audio = new (window.AudioContext || window.webkitAudioContext)();
      // Do not wait here: some browsers hold sound back until a tap, and the recording must still start.
      this.wake = () => { if (this.audio.state === 'suspended') this.audio.resume().catch(() => {}); };
      this.wake(); document.addEventListener('click', this.wake);
      this.out = this.audio.createMediaStreamDestination();
      this.sources.clear();
      this.draw();
      const stream = new MediaStream([
        ...this.canvas.captureStream(FPS).getVideoTracks(), ...this.out.stream.getAudioTracks()]);
      const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
        .find(t => MediaRecorder.isTypeSupported(t));
      this.media = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 150000, audioBitsPerSecond: 32000 });
      this.title = title; this.type = type; this.writes = Promise.resolve();
      const id = this.id = Date.now();
      this.media.ondataavailable = e => {
        if (!e.data.size) return;
        this.writes = this.writes.then(() => store('readwrite', s => s.add({ id, title, type, at: Date.now(), blob: e.data })))
          .catch(err => console.error('Could not keep a recording piece', err));
      };
      this.media.start(10000);
      // A worker timer keeps drawing when this tab is not in front (desktop browsers).
      this.worker = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${1000 / FPS})`])));
      this.worker.onmessage = () => this.draw();
      this.active = true;
    }

    draw() {
      const { share, people } = this.getScene(), g = this.g;
      g.fillStyle = '#14110d'; g.fillRect(0, 0, W, H);
      const cells = [];
      if (share) {
        fit(g, share, 0, 0, 760, H, false);
        const h = Math.min(135, H / Math.max(1, people.length));
        people.forEach((p, i) => cells.push([p, 764, i * h, 196, h - 4]));
      } else {
        const cols = Math.ceil(Math.sqrt(people.length || 1)), rows = Math.ceil(people.length / cols) || 1;
        people.forEach((p, i) => cells.push([p, (i % cols) * W / cols + 2, Math.floor(i / cols) * H / rows + 2, W / cols - 4, H / rows - 4]));
      }
      g.font = '15px system-ui,sans-serif';
      for (const [p, x, y, w, h] of cells) {
        g.fillStyle = '#211d17'; g.fillRect(x, y, w, h);
        if (p.video) fit(g, p.video, x, y, w, h, true);
        g.fillStyle = '#000b'; g.fillRect(x, y + h - 22, Math.min(w, g.measureText(p.name).width + 14), 22);
        g.fillStyle = '#fff'; g.fillText(p.name, x + 7, y + h - 6, w - 10);
      }
      // Connect any voice that has appeared, drop any that has gone.
      const live = new Set(people.map(p => p.audio).filter(t => t && t.readyState === 'live'));
      for (const t of live) if (!this.sources.has(t)) {
        const node = this.audio.createMediaStreamSource(new MediaStream([t]));
        node.connect(this.out); this.sources.set(t, node);
      }
      for (const [t, node] of this.sources) if (!live.has(t)) { node.disconnect(); this.sources.delete(t); }
    }

    async stop() {
      if (!this.active) return;
      this.active = false;
      this.worker.terminate();
      document.removeEventListener('click', this.wake);
      await new Promise(ok => { this.media.onstop = ok; this.media.stop(); });
      await this.writes;
      await this.audio.close();
    }

    // Saves everything kept on this device, one file per recording, then clears it.
    static async saveAll(only) {
      const pieces = (await store('readonly', s => s.getAll()) || []).filter(p => !only || p.id === only);
      const groups = new Map();
      for (const p of pieces) (groups.get(p.id) || groups.set(p.id, []).get(p.id)).push(p);
      for (const [id, list] of groups) {
        const { title, type } = list[0];
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(list.map(p => p.blob), { type }));
        const when = new Date(id).toISOString().slice(0, 16).replace(/[T:]/g, '-');
        a.download = `DeoMeet ${title} ${when}.${type.includes('mp4') ? 'mp4' : 'webm'}`.replace(/[^\w .-]/g, '');
        document.body.append(a); a.click(); a.remove();
      }
      return groups.size;
    }
    // Kept pieces with their keys, all of them or one recording's.
    static async pieces(id) {
      let keys;
      const values = await store('readonly', s => { keys = s.getAllKeys(); return s.getAll(); }) || [];
      return values.map((v, i) => Object.assign({ key: keys.result[i] }, v)).filter(v => !id || v.id === id);
    }
    static async remove(id) {
      const mine = await this.pieces(id);
      await store('readwrite', s => { mine.forEach(p => s.delete(p.key)); });
    }
    static clear() { return store('readwrite', s => s.clear()); }
    static async pending() { return (await store('readonly', s => s.count())) || 0; }
  }
  window.FortisRecorder = Recorder;
})();
