// Sends class and meeting recordings to the Deo Fortis site so supervisors can find them.
// Pieces go up every few minutes during the class. Anything not sent stays on this device.
(() => {
  const CFG = window.FORTIS_CONFIG, BUCKET = 'class-recordings';
  const PER_PART = 6,  MAX_PART = 60;              // 10-second pieces per uploaded part
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey,
    { auth: { storageKey: 'df-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });

  const isRoom = title => /^Room [\w-]{1,40}$/.test(title || '');   // classes and meetings
  const readState = id => { try { return JSON.parse(localStorage.getItem('fortis-up-' + id)) || null; } catch { return null; } };
  const writeState = (id, s) => { try { localStorage.setItem('fortis-up-' + id, JSON.stringify(s)); } catch {} };

  let queue = Promise.resolve(), warned = false;
  // Resolves true once everything asked for is safely on the site.
  function push(id, final) {
    const run = queue.then(() => send(id, final)).catch(err => { console.error('Recording upload', err); warned = err.message || true; return false; });
    queue = run;
    return run;
  }

  async function send(id, final) {
    warned = false;
    const rows = await window.FortisRecorder.pieces(id);
    if (!rows.length || !isRoom(rows[0].title)) return false;
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user;
    if (!user) throw new Error('Sign in on the Deo Fortis site first');
    const state = readState(id) || { rec: crypto.randomUUID(), parts: 0, last: 0, bytes: 0, user: user.id };
    if (state.user !== user.id) throw new Error('This recording belongs to another account');
    writeState(id, state);
    const { title, type } = rows[0];
    const save = ended => sb.rpc('save_recording_part', {
      p_id: state.rec, p_room: title.slice(5).toUpperCase(), p_started: new Date(id).toISOString(),
      p_mime: type, p_parts: state.parts, p_bytes: state.bytes, p_ended: ended
    }).then(r => { if (r.error) throw r.error; });
    const waiting = rows.filter(r => r.key > state.last);
    while (waiting.length >= PER_PART || (final && waiting.length)) {
      const take = waiting.splice(0, MAX_PART);
      const blob = new Blob(take.map(r => r.blob), { type });
      const path = `${user.id}/${state.rec}/${String(state.parts + 1).padStart(4, '0')}.part`;
      const up = await sb.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: type.split(';')[0] });
      if (up.error) throw up.error;
      state.parts++; state.bytes += blob.size; state.last = take[take.length - 1].key;
      writeState(id, state);
      await save(false);
    }
    if (final) {
      if (!state.parts) return false;
      await save(true);
      await window.FortisRecorder.remove(id);
      localStorage.removeItem('fortis-up-' + id);
    }
    return true;
  }

  // Finishes uploads that were cut off (closed tab, lost internet). Skips anything still being recorded.
  async function resume(minAge = 120000) {
    const rows = await window.FortisRecorder.pieces();
    const newest = new Map();
    for (const r of rows) if (isRoom(r.title)) newest.set(r.id, Math.max(newest.get(r.id) || 0, r.at || 0));
    let sent = 0;
    for (const [id, at] of newest) if (Date.now() - at > minAge && await push(id, true)) sent++;
    return sent;
  }

  const signedIn = async () => !!(await sb.auth.getSession()).data?.session;
  window.FortisUpload = { push, resume, signedIn, problem: () => warned };
})();
