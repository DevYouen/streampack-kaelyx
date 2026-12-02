/* Enregistreur et relais des POV — tourne dans une fenêtre cachée de l'application de bureau (electron/povrec.js).
   Chaque POV est ouverte dans sa propre fenêtre cachée (/povrec/src.html) ; ici on la capture (image + son) et :
   - le son passe dans le limiteur (gain + plafond en dB, /povrec/kx-limiter.js) : c'est ce son-là, et lui seul, qui sort ;
   - RELAIS : l'image et le son limité sont envoyés en direct (WebRTC local) aux overlays /pov qui les demandent.
     L'overlay ne joue plus le lecteur Twitch lui-même : le plafond est garanti dans OBS comme dans Streamlabs ;
   - REPLAY (si activé) : encodage continu (H.264 + AAC) des dernières secondes ; sur demande, elles deviennent un MP4. */
const recs = new Map();   // id joueur -> capture
const cons = new Map();   // n° de consommateur (overlay) -> { pc, id, preview, at }
let keepSec = 30;         // durée gardée (réglage « Durée du replay »)

const KEY_EVERY = 2e6;    // une image clé toutes les 2 s : un replay commence au plus 2 s avant la durée demandée
const MAX_CONS = 4;       // overlays servis par POV (OBS, Streamlabs, aperçu…) : au-delà, le plus ancien est fermé

function fail(r, msg) {
  if (r.state === 'error') return;
  r.state = 'error'; r.error = msg;
  stopRec(r);
}
function stopRec(r) {
  r.stopped = true;
  try { r.stream.getTracks().forEach(t => t.stop()); } catch {}
  try { r.gen && r.gen.stop(); } catch {}
  closeEncoders(r);
}
function closeEncoders(r) {
  try { if (r.venc && r.venc.state !== 'closed') r.venc.close(); } catch {}
  try { if (r.aenc && r.aenc.state !== 'closed') r.aenc.close(); } catch {}
  r.venc = null; r.aenc = null; r.video = []; r.audio = []; r.vcfg = null; r.acfg = null;
}
// Lit une piste image par image (ou bloc de son par bloc de son) tant que l'enregistreur tourne
async function pump(r, reader, fn) {
  try {
    while (!r.stopped) {
      const { value, done } = await reader.read();
      if (done) break;
      if (r.stopped) { value.close(); break; }
      fn(value);
    }
  } catch (e) { if (!r.stopped) fail(r, 'lecture : ' + e.message); }
  try { reader.releaseLock(); } catch {}
}
// Ne garde que les dernières secondes ; on coupe toujours sur une image clé pour que le clip démarre net
function trim(r) {
  const v = r.video;
  if (v.length < 2) return;
  const cutoff = v[v.length - 1].ts - (keepSec + 1) * 1e6;
  let k = 0;
  for (let i = 0; i < v.length && v[i].ts <= cutoff; i++) if (v[i].key) k = i;
  if (k > 0) v.splice(0, k);
  const t0 = v[0].ts - 5e5;
  let j = 0;
  while (j < r.audio.length && r.audio[j].ts < t0) j++;
  if (j) r.audio.splice(0, j);
}

/* ---------- Son : limiteur, puis piste générée (relais) et encodeur AAC (replay) ----------
   Les blocs de son gardent leur horodatage de capture (moins le retard du limiteur) : image et son restent calés. */
function audioPipe(r, at) {
  r.gen = new MediaStreamTrackGenerator({ kind: 'audio' });
  const writer = r.gen.writable.getWriter();
  // Tampons réutilisés d'un bloc à l'autre (100 blocs par seconde : pas d'allocation à chaque fois).
  // Les canaux de sortie sont des vues dans un seul tampon : l'AudioData est créé directement depuis lui (il en fait une copie).
  let size = 0, chans = 0, inP = [], outP = [], data = null;
  pump(r, new MediaStreamTrackProcessor({ track: at }).readable.getReader(), a => {
    const frames = a.numberOfFrames, ch = Math.min(2, a.numberOfChannels), sr = a.sampleRate;
    if (!r.lim || r.lim.sampleRate !== sr) r.lim = KXLimiter.create({ sampleRate: sr, gainDb: r.gain, ceilDb: r.ceil });
    if (frames !== size || ch !== chans) {
      size = frames; chans = ch;
      data = new Float32Array(frames * ch);
      inP = Array.from({ length: ch }, () => new Float32Array(frames));
      outP = Array.from({ length: ch }, (_, c) => data.subarray(c * frames, (c + 1) * frames));
    }
    for (let c = 0; c < ch; c++) a.copyTo(inP[c], { planeIndex: c, format: 'f32-planar' });
    const ts = a.timestamp - Math.round(r.lim.latency / sr * 1e6);
    a.close();
    r.lim.process(inP, outP, frames);
    const out = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: frames, numberOfChannels: ch, timestamp: ts, data });
    r.audioAt = performance.now();
    if (r.aenc) {
      try {
        if (r.aenc.state === 'unconfigured') r.aenc.configure({ codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: ch, bitrate: 160000 });
        if (r.aenc.state === 'configured') r.aenc.encode(out); // l'encodeur garde sa propre copie
      } catch (e) { r.audioError = e.message; }
    }
    writer.write(out).catch(() => {}); // la piste générée prend le bloc (et le libère)
  });
}

/* ---------- Replay : encodeurs démarrés / arrêtés sans toucher à la capture (le relais continue) ---------- */
async function setReplay(r, on) {
  r.replay = !!on;
  if (!r.replay) { closeEncoders(r); return; }
  if (r.venc) return;
  const vconf = { codec: r.cfg.height > 720 ? 'avc1.640032' : 'avc1.64001F', width: r.cfg.width, height: r.cfg.height, bitrate: r.cfg.bitrate,
    framerate: r.cfg.fps, hardwareAcceleration: 'prefer-hardware', avc: { format: 'avc' }, latencyMode: 'realtime' };
  if (!(await VideoEncoder.isConfigSupported(vconf)).supported) vconf.hardwareAcceleration = 'no-preference';
  if (!(await VideoEncoder.isConfigSupported(vconf)).supported) { r.replayError = 'encodage H.264 indisponible sur ce PC'; return; }
  if (!r.replay || r.stopped || r.venc) return; // désactivé (ou relancé) pendant la vérification
  r.replayError = '';
  r.venc = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta && meta.decoderConfig) r.vcfg = meta.decoderConfig;
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      r.video.push({ data, ts: chunk.timestamp, key: chunk.type === 'key' });
      trim(r);
    },
    error: e => { r.replayError = 'encodage de l’image : ' + e.message; closeEncoders(r); }
  });
  r.venc.configure(vconf);
  r.lastKey = -Infinity;
  if (r.at) r.aenc = new AudioEncoder({
    output: (chunk, meta) => {
      if (meta && meta.decoderConfig) r.acfg = meta.decoderConfig;
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      r.audio.push({ data, ts: chunk.timestamp, dur: chunk.duration || 0 });
    },
    error: e => { r.audioError = e.message; } // sans son, le replay reste possible
  });
  if (r.vpump) return;
  r.vpump = true;
  pump(r, new MediaStreamTrackProcessor({ track: r.vt }).readable.getReader(), f => {
    r.fpsCount++;
    // Pas de replay, ou PC trop chargé : on saute l'image plutôt que de prendre du retard
    if (!r.venc || r.venc.state !== 'configured' || r.venc.encodeQueueSize > 6) { if (r.venc) r.dropped++; f.close(); return; }
    const key = f.timestamp - r.lastKey >= KEY_EVERY;
    if (key) r.lastKey = f.timestamp;
    r.venc.encode(f, { keyFrame: key });
    r.frames++;
    f.close();
  });
}

async function start(id, cfg) {
  const old = recs.get(id);
  if (old) stopRec(old);
  keepSec = cfg.seconds || 30;
  // La fenêtre à capturer est choisie par l'application (une seule demande à la fois)
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { width: cfg.width, height: cfg.height, frameRate: cfg.fps },
    audio: { channelCount: 2, echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: true }
  });
  const vt = stream.getVideoTracks()[0], at = stream.getAudioTracks()[0];
  try { vt.contentHint = 'motion'; } catch {} // jeu vidéo : l'encodeur du relais privilégie la fluidité
  const r = { id, cfg, stream, vt, at, video: [], audio: [], vcfg: null, acfg: null, state: 'rec', error: '', stopped: false,
    lastKey: -Infinity, frames: 0, fpsCount: 0, fps: 0, dropped: 0, replay: false, replayError: '', gain: cfg.gain ?? 0, ceil: cfg.ceil ?? -12,
    lim: null, gen: null, out: null, venc: null, aenc: null, vpump: false, audioAt: 0 };
  recs.set(id, r);
  if (at) audioPipe(r, at);
  r.out = new MediaStream(r.gen ? [vt, r.gen] : [vt]);
  // Overlays déjà branchés sur cette POV (capture relancée) : nouvelle image et nouveau son, sans renégocier
  for (const c of cons.values()) if (c.id === id) bindTracks(c, r);
  vt.addEventListener('ended', () => fail(r, 'capture interrompue'));
  await setReplay(r, cfg.replay);
  const s = vt.getSettings();
  return { width: s.width, height: s.height, audio: !!at };
}

function stop(id) {
  const r = recs.get(id);
  if (r) { stopRec(r); recs.delete(id); }
  for (const [cid, c] of cons) if (c.id === id) closeCons(cid);
}
function setAudio(id, gain, ceil) {
  const r = recs.get(id); if (!r) return;
  r.gain = gain; r.ceil = ceil;
  if (r.lim) r.lim.set({ gainDb: gain, ceilDb: ceil });
}

/* ---------- Relais WebRTC vers les overlays /pov ----------
   L'overlay envoie une offre (réception seule) ; on répond avec l'image capturée et le son limité, dans le même flux
   (le navigateur de l'overlay cale le son sur l'image). Pas de serveur STUN : tout reste sur ce PC. */
const QUAL = { // débit et images par seconde envoyés à OBS / Streamlabs selon la qualité choisie
  720: { kbps: 6000, fps: 30 }, 1080: { kbps: 9000, fps: 30 }, '720-60': { kbps: 8000, fps: 60 }, '1080-60': { kbps: 12000, fps: 60 }
};
function sdpStereo(sdp) { // Opus stéréo à 256 kb/s (par défaut le navigateur enverrait du mono)
  return sdp.replace(/a=fmtp:(\d+) ([^\r\n]*)/g, (m, pt, p) => new RegExp('a=rtpmap:' + pt + ' opus/', 'i').test(sdp) && !/stereo=1/.test(p)
    ? `a=fmtp:${pt} ${p};stereo=1;sprop-stereo=1;maxaveragebitrate=256000` : m);
}
function sdpStartRate(sdp, kbps) { // démarre directement à un débit correct (sinon quelques secondes d'image floue)
  const start = Math.min(kbps, 4000), max = kbps;
  return sdp.replace(/a=rtpmap:(\d+) (H264|VP8|VP9|AV1)\/90000\r\n/gi, (m, pt) => {
    if (new RegExp('a=fmtp:' + pt + ' ').test(sdp)) return m;
    return m + `a=fmtp:${pt} x-google-start-bitrate=${start};x-google-max-bitrate=${max}\r\n`;
  }).replace(/a=fmtp:(\d+) ([^\r\n]*)/g, (m, pt, p) => new RegExp('a=rtpmap:' + pt + ' (H264|VP8|VP9|AV1)/', 'i').test(sdp) && !/x-google-start-bitrate/.test(p)
    ? `a=fmtp:${pt} ${p};x-google-start-bitrate=${start};x-google-max-bitrate=${max}` : m);
}
const iceDone = (pc, ms) => new Promise(ok => {
  if (pc.iceGatheringState === 'complete') return ok();
  const f = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', f); ok(); } };
  pc.addEventListener('icegatheringstatechange', f);
  setTimeout(ok, ms);
});
function bindTracks(c, r) {
  for (const t of c.pc.getTransceivers()) {
    const kind = t.receiver.track.kind, track = kind === 'video' ? r.vt : r.gen;
    if (track) t.sender.replaceTrack(track).catch(() => {});
  }
}
function closeCons(cid) {
  const c = cons.get(cid); if (!c) return;
  cons.delete(cid);
  try { c.pc.close(); } catch {}
}
async function answer(id, cid, sdp, opts = {}) {
  const r = recs.get(id);
  if (!r || r.state !== 'rec') throw new Error(r ? r.error || 'capture arrêtée' : 'POV pas encore prête');
  closeCons(cid);
  const mine = [...cons.entries()].filter(([, c]) => c.id === id).sort((a, b) => a[1].at - b[1].at);
  while (mine.length >= MAX_CONS) closeCons(mine.shift()[0]);
  const q = QUAL[r.cfg.key] || QUAL[720];
  const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
  const c = { pc, id, preview: !!opts.preview, at: Date.now() };
  cons.set(cid, c);
  pc.addEventListener('connectionstatechange', () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { if (cons.get(cid) === c) closeCons(cid); }
    if (pc.connectionState === 'disconnected') setTimeout(() => { if (cons.get(cid) === c && pc.connectionState === 'disconnected') closeCons(cid); }, 8000);
  });
  const kbps = c.preview ? 900 : q.kbps;
  try { await pc.setRemoteDescription({ type: 'offer', sdp: sdpStartRate(sdpStereo(sdp), kbps) }); }
  catch { await pc.setRemoteDescription({ type: 'offer', sdp }); } // offre inhabituelle : sans les réglages de débit
  for (const t of pc.getTransceivers()) {
    const kind = t.receiver.track.kind, track = kind === 'video' ? r.vt : r.gen;
    if (!track) continue;
    t.direction = 'sendonly';
    await t.sender.replaceTrack(track);
    t.sender.setStreams(r.out);
  }
  const ans = await pc.createAnswer();
  ans.sdp = sdpStereo(ans.sdp);
  await pc.setLocalDescription(ans);
  await iceDone(pc, 2500);
  for (const s of pc.getSenders()) {
    if (!s.track || s.track.kind !== 'video') continue;
    const p = s.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    const e = p.encodings[0];
    e.maxBitrate = kbps * 1000;
    e.maxFramerate = c.preview ? Math.min(30, q.fps) : q.fps;
    if (c.preview) e.scaleResolutionDownBy = Math.max(1, r.cfg.height / 360); // aperçu de l'admin : ~360p suffit
    p.degradationPreference = c.preview ? 'balanced' : 'maintain-resolution';
    await s.setParameters(p).catch(() => {});
  }
  return pc.localDescription.sdp;
}

// Les `seconds` dernières secondes en MP4 (démarre sur l'image clé juste avant)
function clip(id, seconds) {
  const r = recs.get(id);
  if (!r || r.state !== 'rec') throw new Error(r ? r.error || 'enregistrement arrêté' : 'POV non enregistrée');
  if (!r.replay) throw new Error('replay désactivé pour cette POV');
  if (r.replayError) throw new Error(r.replayError);
  const v = r.video;
  if (!r.vcfg || v.length < 10) throw new Error('enregistrement en cours de démarrage, réessaie dans quelques secondes');
  const end = v[v.length - 1].ts, from = end - seconds * 1e6;
  let s = -1;
  for (let i = 0; i < v.length; i++) if (v[i].key && (s < 0 || v[i].ts <= from)) s = i;
  if (s < 0) throw new Error('aucune image clé, réessaie dans quelques secondes');
  const vs = v.slice(s), t0 = vs[0].ts;
  const as = r.acfg ? r.audio.filter(a => a.ts >= t0 && a.ts <= end + 2e5) : [];
  const target = new Mp4Muxer.ArrayBufferTarget();
  const mux = new Mp4Muxer.Muxer({
    target, fastStart: 'in-memory', firstTimestampBehavior: 'cross-track-offset',
    video: { codec: 'avc', width: r.vcfg.codedWidth || r.cfg.width, height: r.vcfg.codedHeight || r.cfg.height, frameRate: r.cfg.fps },
    audio: as.length ? { codec: 'aac', numberOfChannels: r.acfg.numberOfChannels, sampleRate: r.acfg.sampleRate } : undefined
  });
  // Image et son entrelacés dans l'ordre du temps (même horloge de capture pour les deux)
  let i = 0, j = 0;
  while (i < vs.length || j < as.length) {
    if (j >= as.length || (i < vs.length && vs[i].ts <= as[j].ts)) {
      const c = vs[i], next = vs[i + 1];
      mux.addVideoChunkRaw(c.data, c.key ? 'key' : 'delta', c.ts - t0, next ? next.ts - c.ts : 1e6 / r.cfg.fps, i === 0 ? { decoderConfig: r.vcfg } : undefined);
      i++;
    } else {
      const a = as[j];
      mux.addAudioChunkRaw(a.data, 'key', Math.max(0, a.ts - t0), a.dur || 21333, j === 0 ? { decoderConfig: r.acfg } : undefined);
      j++;
    }
  }
  mux.finalize();
  return { buf: target.buffer, duration: (end - t0) / 1e6, audio: as.length > 0, width: r.cfg.width, height: r.cfg.height };
}

// État envoyé à l'application chaque seconde (affiché dans l'admin)
setInterval(() => {
  const now = performance.now();
  const list = [...recs.values()].map(r => {
    const v = r.video;
    const firstKey = v.find(c => c.key);
    const sec = firstKey ? Math.min(keepSec, (v[v.length - 1].ts - firstKey.ts) / 1e6) : 0;
    r.fps = r.fpsCount; r.fpsCount = 0;
    let relay = 0, all = 0;
    for (const c of cons.values()) if (c.id === r.id && c.pc.connectionState === 'connected') { all++; if (!c.preview) relay++; }
    return { id: r.id, state: r.state, error: r.error, seconds: Math.floor(sec), fps: r.fps, replay: r.replay, replayError: r.replayError || '',
      audio: !!r.at && now - r.audioAt < 2000 && !r.audioError, relay, cons: all };
  });
  window.kxRec && kxRec.status(list);
}, 1000);
// Niveaux du son (après limiteur) dix fois par seconde : vu-mètres de l'admin
setInterval(() => {
  const list = [];
  for (const r of recs.values()) if (r.lim && r.state === 'rec') list.push({ id: r.id, ...r.lim.meter() });
  if (list.length && window.kxRec && kxRec.meter) kxRec.meter(list);
}, 100);

// Appelé par l'application (electron/povrec.js)
window.KXR = {
  start, stop,
  setSeconds: s => { keepSec = s; },
  setReplay: (id, on) => { const r = recs.get(id); if (r) return setReplay(r, on); },
  audio: setAudio,
  answer: (id, cid, sdp, opts) => answer(id, cid, sdp, opts).then(s => ({ sdp: s }), e => ({ error: (e && e.message) || String(e) })),
  close: closeCons,
  clip: (id, seconds, req) => {
    try { const c = clip(id, seconds); kxRec.clip(req, c.buf, { duration: c.duration, audio: c.audio, width: c.width, height: c.height }); }
    catch (e) { kxRec.clip(req, null, { error: e.message }); }
  }
};
