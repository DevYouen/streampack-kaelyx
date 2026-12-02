// Relais et replay des POV (application de bureau seulement)
// - une fenêtre cachée par POV (/povrec/src.html) joue le live du joueur, son coupé sur le PC ;
// - une fenêtre cachée (/povrec/rec.html) capture ces fenêtres (image + son) :
//   · le son passe par le limiteur (gain + plafond en dB de chaque joueur) ;
//   · RELAIS : image + son limité envoyés en direct (WebRTC local) aux overlays /pov, dans OBS comme dans Streamlabs ;
//   · REPLAY (si activé) : les N dernières secondes encodées, renvoyées en MP4 sur demande.
// - la lecture est relancée toutes les 5 s si elle se met en pause ou s'arrête : jamais besoin d'un clic du caster.
// Uniquement le lecteur officiel Twitch (ou VDO.Ninja) tel qu'il s'affiche dans les POV : aucune autre source.
const { BrowserWindow, session, ipcMain } = require('electron');
const path = require('path');

const QUALITY = {
  720: { width: 1280, height: 720, fps: 30, bitrate: 4.5e6 }, '720-60': { width: 1280, height: 720, fps: 60, bitrate: 6e6 },
  1080: { width: 1920, height: 1080, fps: 30, bitrate: 8e6 }, '1080-60': { width: 1920, height: 1080, fps: 60, bitrate: 11e6 }
};
const MAX = 8;

const channelOf = p => (p.povChannel || p.twitch || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?twitch\.tv\//i, '').split(/[/?#]/)[0].toLowerCase();
const sourceKey = p => p.povSource === 'vdo' ? (p.povVdo ? 'vdo:' + p.povVdo : '') : p.povSource === 'obs' ? '' : (channelOf(p) ? 'tw:' + channelOf(p) : '');
const J = v => JSON.stringify(v);

module.exports = function createPovRec({ server }) {
  const base = `http://127.0.0.1:${server.port}`;
  const recSes = session.fromPartition('kx-povrec');
  const srcSes = session.fromPartition('kx-povsrc');
  let rec = null, recReady = null, pendingSrc = null, lock = Promise.resolve();
  const srcs = new Map();     // id -> { win, key, kick, replay, audioKey, ready }
  let statuses = new Map();   // id -> état envoyé par l'enregistreur
  const failed = new Map();   // id -> erreur au démarrage de la capture (l'enregistreur ne la connaît pas)
  const clipWait = new Map(); // n° de demande -> resolve
  let reqN = 0, cfgKey = '', destroyed = false;

  // getDisplayMedia de l'enregistreur : on lui donne la fenêtre de POV en attente, rien d'autre
  recSes.setDisplayMediaRequestHandler((req, cb) => {
    const w = pendingSrc; pendingSrc = null;
    const me = rec && !rec.isDestroyed() && rec.webContents.mainFrame, f = req.frame;
    if (!w || w.isDestroyed() || !me || !f || f.processId !== me.processId || f.routingId !== me.routingId) return cb({});
    cb({ video: w.webContents.mainFrame, audio: w.webContents.mainFrame });
  });
  // Permissions : l'enregistreur peut seulement capturer (fenêtre choisie ci-dessus) ; les fenêtres de POV n'ont droit à rien
  recSes.setPermissionRequestHandler((wc, perm, cb) => cb(!!rec && !rec.isDestroyed() && wc === rec.webContents && (perm === 'media' || perm === 'display-capture')));
  srcSes.setPermissionRequestHandler((wc, perm, cb) => cb(false));

  const fromRec = e => rec && !rec.isDestroyed() && e.sender === rec.webContents;
  ipcMain.on('kxrec:status', (e, list) => {
    if (!fromRec(e) || !Array.isArray(list)) return;
    statuses = new Map(list.map(s => [s.id, s]));
    for (const s of list) failed.delete(s.id);
    report();
  });
  ipcMain.on('kxrec:meter', (e, list) => {
    if (!fromRec(e) || !Array.isArray(list)) return;
    server.povMeter(list.map(m => ({ id: String(m.id), in: +m.in, out: +m.out, rms: +m.rms, gr: +m.gr })));
  });
  ipcMain.on('kxrec:clip', (e, req, buf, meta) => {
    if (!fromRec(e)) return;
    const done = clipWait.get(req); if (!done) return;
    clipWait.delete(req); done({ buf, meta: meta || {} });
  });

  function report() {
    const st = server.getState();
    const list = [...srcs.entries()].map(([id, en]) => {
      const p = st.players.find(x => x.id === id) || {};
      const s = statuses.get(id) || failed.get(id) || { state: 'starting', seconds: 0 };
      return { id, pseudo: p.pseudo || id, state: s.state, seconds: s.seconds || 0, fps: s.fps || 0, audio: !!s.audio, error: s.error || '',
        replay: !!en.replay, replayError: s.replayError || '', relay: s.relay || 0 };
    });
    server.povrecStatus({ list });
  }

  function ensureRec() {
    if (rec && !rec.isDestroyed()) return recReady;
    rec = new BrowserWindow({ show: false, width: 320, height: 240, title: 'Kaelyx · relais et replay des POV',
      webPreferences: { partition: 'kx-povrec', preload: path.join(__dirname, 'povrec-preload.js'), sandbox: true, contextIsolation: true,
        backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
    rec.webContents.setAudioMuted(true);
    rec.on('closed', () => { rec = null; });
    // L'enregistreur a planté : on repart de zéro (toutes les captures sont relancées, les overlays se reconnectent seuls)
    rec.webContents.on('render-process-gone', () => { if (destroyed) return; try { rec.destroy(); } catch {} rec = null; restartAll(); });
    recReady = rec.loadURL(base + '/povrec/rec.html').catch(() => {});
    return recReady;
  }
  const recJs = (code, gesture = true) => ensureRec().then(() => rec && !rec.isDestroyed() ? rec.webContents.executeJavaScript(code, gesture) : null);
  // Une capture à la fois (le gestionnaire ci-dessus sert la fenêtre en attente)
  const serial = fn => (lock = lock.then(fn, fn));

  function cfg() {
    const c = server.getState().povrec || {};
    const key = QUALITY[c.quality] ? String(c.quality) : '720';
    return { ...QUALITY[key], key, seconds: Math.max(10, Math.min(60, Number(c.seconds) || 30)) };
  }
  const audioOf = p => ({ gain: Number(p.povGain) || 0, ceil: Number.isFinite(Number(p.povCeil)) ? Number(p.povCeil) : -12 });

  // Clic de souris réel dans la fenêtre cachée (coordonnées de la fenêtre ; par défaut au centre du lecteur)
  function clickAt(win, x, y) {
    if (win.isDestroyed()) return;
    if (x === undefined) { const [w, h] = win.getContentSize(); x = w / 2; y = h / 2; }
    x = Math.round(x); y = Math.round(y);
    try {
      win.webContents.sendInputEvent({ type: 'mouseMove', x, y });
      win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      win.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    } catch {}
  }
  /* Avertissement Twitch « Le contenu de … est destiné à certains publics » (ou ancien avertissement « contenu pour adultes ») :
     il recouvre la vidéo d'une image fixe tant qu'on n'a pas cliqué sur « Commencer à regarder ». Le caster ne peut pas
     cliquer dans le lecteur depuis OBS ou Streamlabs : l'application le fait pour lui, dans sa fenêtre cachée (la chaîne a été
     choisie par le caster). Un vrai clic de souris, puis un clic par le code si l'avertissement est toujours là. */
  const GATE = ['content-classification-gate-overlay-start-watching-button', 'player-overlay-mature-accept'].map(t => `[data-a-target="${t}"]`).join(',');
  async function passGate(win, entry) {
    if (win.isDestroyed()) return false;
    const wc = win.webContents, walk = f => [f, ...f.frames.flatMap(walk)];
    for (const f of walk(wc.mainFrame)) {
      if (f === wc.mainFrame || !/^https:\/\/(player|www|embed)\.twitch\.tv\//.test(f.url || '')) continue;
      const r = await f.executeJavaScript(`(() => { const b = document.querySelector(${J(GATE)}); if (!b || !b.offsetWidth) return null;
        const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; })()`).catch(() => null);
      if (!r) continue;
      const off = await wc.executeJavaScript(`(() => { const i = document.querySelector('#v iframe'); const q = i ? i.getBoundingClientRect() : { x: 0, y: 0 }; return { x: q.x, y: q.y }; })()`).catch(() => ({ x: 0, y: 0 }));
      entry.gates = (entry.gates || 0) + 1;
      if (entry.gates % 2) clickAt(win, off.x + r.x, off.y + r.y);
      else f.executeJavaScript(`(() => { const b = document.querySelector(${J(GATE)}); if (b) b.click(); })()`, true).catch(() => {});
      return true;
    }
    return false;
  }

  /* Pubs Twitch : elles peuvent se mettre en pause toutes seules dans une fenêtre qui n'a pas le focus, et cliquer dessus
     ouvre le site de l'annonceur (et la met en pause). On relance donc par le code, dans chaque cadre du lecteur (pub comprise),
     toute vidéo visible en pause : la pub va jusqu'au bout et le direct reprend seul. Renvoie aussi si une pub est en cours. */
  const AD_DOM = '[data-a-target*="video-ad" i],[data-a-target*="ad-countdown" i],[data-test-selector*="ad-banner" i],[class*="video-ad" i],[class*="ad-overlay" i]';
  /* Par précaution, chaque cadre du lecteur se croit au premier plan et actif (certaines régies publicitaires mettent
     en pause une pub qui n'est pas regardée). Pubs figées : voir la relance plus bas.
     nudge = true : la vidéo n'avance plus depuis 5 s. Si des images sont déjà chargées plus loin (trou dans le flux, fréquent
     à la jonction pub / direct), on saute le trou ; sinon on relance la lecture (pause puis lecture). */
  const VISIBLE = `if (!window.__kxVis) { window.__kxVis = 1; try {
      const D = Document.prototype, def = (k, v) => Object.defineProperty(D, k, { configurable: true, get: () => v });
      D.hasFocus = () => true; def('visibilityState', 'visible'); def('hidden', false); def('webkitHidden', false);
      for (const t of ['visibilitychange', 'webkitvisibilitychange', 'blur']) {
        window.addEventListener(t, e => e.stopImmediatePropagation(), true); document.addEventListener(t, e => e.stopImmediatePropagation(), true); }
    } catch {} }`;
  async function resumeVideos(win, nudge) {
    let ad = false, vids = 0, sig = '';
    if (win.isDestroyed()) return { ad, vids, sig };
    const walk = f => [f, ...f.frames.flatMap(walk)];
    for (const f of walk(win.webContents.mainFrame)) {
      if (f === win.webContents.mainFrame) continue;
      const own = /^https:\/\/([\w-]+\.)?(twitch\.tv|vdo\.ninja)\//.test(f.url || '');
      const r = await f.executeJavaScript(`(() => { ${VISIBLE}
        let vids = 0, sig = '';
        for (const v of document.querySelectorAll('video')) {
          if (!v.offsetWidth || v.ended) continue;
          vids++; sig += v.currentTime.toFixed(2) + ',';
          let jump = -1;
          if (${!!nudge}) for (let i = 0; i < v.buffered.length; i++) if (v.buffered.end(i) > v.currentTime + .5) { jump = Math.max(v.currentTime, v.buffered.start(i)) + .1; break; }
          if (jump > v.currentTime + .05) { v.currentTime = jump; v.play().catch(() => {}); }
          else if (v.paused && v.readyState >= 2) v.play().catch(() => {});
          else if (${!!nudge} && !v.paused) { v.pause(); v.play().catch(() => {}); }
        }
        return { vids, sig, ad: !!document.querySelector(${J(AD_DOM)}) }; })()`, true).catch(() => null);
      if (!r) continue;
      vids += r.vids; sig += r.sig + '|';
      if (r.ad || (!own && r.vids)) ad = true; // cadre d'une régie publicitaire avec une vidéo : pub en cours
    }
    return { ad, vids, sig };
  }

  function startSrc(p, replay) {
    const c = cfg();
    const win = new BrowserWindow({ show: false, width: c.width, height: c.height, useContentSize: true, title: 'Kaelyx · POV ' + p.pseudo,
      webPreferences: { partition: 'kx-povsrc', sandbox: true, contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
    win.webContents.setAudioMuted(true); // jamais de son sur le PC : seule la capture l'entend
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    // Fenêtre cachée mais considérée comme visible : sans ça, Chromium ne redessine plus la vidéo (1 image/s capturée)
    // et le lecteur Twitch refuse la lecture automatique. stayHidden = false : rendu normal ; stayAwake = true : pas de mise en veille.
    try { win.webContents.incrementCapturerCount({ width: c.width, height: c.height }, false, true); } catch {}
    const a = audioOf(p);
    const entry = { win, key: sourceKey(p) + '|' + c.key, kick: null, replay, audioKey: J(a), ready: false };
    srcs.set(p.id, entry);
    statuses.delete(p.id); failed.delete(p.id);
    win.on('closed', () => { if (srcs.get(p.id) === entry) srcs.delete(p.id); });
    win.webContents.on('render-process-gone', () => { if (srcs.get(p.id) === entry) { stopSrc(p.id); setTimeout(sync, 2000); } });
    win.loadURL(`${base}/povrec/src.html?p=${encodeURIComponent(p.id)}&h=${c.height}`).catch(() => {});
    win.webContents.once('did-finish-load', () => serial(async () => {
      if (srcs.get(p.id) !== entry || win.isDestroyed()) return;
      pendingSrc = win;
      // Le résultat revient en texte simple (une erreur du navigateur ne traverse pas telle quelle)
      const cur = server.getState().players.find(x => x.id === p.id) || p, au = audioOf(cur);
      entry.audioKey = J(au);
      const conf = { ...c, replay: entry.replay, gain: au.gain, ceil: au.ceil };
      let r;
      try { r = await recJs(`KXR.start(${J(p.id)}, ${J(conf)}).then(() => '', e => (e && (e.name + ' : ' + e.message)) || String(e))`); }
      catch (e) { r = String((e && e.message) || e); }
      if (r) { failed.set(p.id, { id: p.id, state: 'error', error: r.replace(/^Error : /, '') }); report(); }
      else entry.ready = true;
      pendingSrc = null;
    }));
    // Lecture et son relancés toutes les 5 s (le lecteur Twitch peut se mettre en pause, en sourdine, s'arrêter,
    // passer une pub ou afficher un avertissement qui attend un clic) ; premier passage 3 s après le chargement
    // Vidéo figée (l'image ne bouge plus ; typiquement une pub Twitch dont le flux s'arrête, constaté sur de vraies pubs) :
    // dès 5 s, saut des trous du flux et changement de qualité (encore à 15 s) (le lecteur recharge le flux, la pub repart
    // ou le direct revient) ; à 30 s, lecteur recréé. Jamais quand la chaîne est hors ligne.
    let lastSig = '', still = 0;
    const kick = async () => {
      if (win.isDestroyed() || srcs.get(p.id) !== entry) return;
      if (await passGate(win, entry)) return;
      const { ad, vids, sig } = await resumeVideos(win, still >= 5000);
      const r = await win.webContents.executeJavaScript(`window.kxKick ? kxKick(${ad}) : ""`, true).catch(() => '');
      if (!vids || r === 'offline' || r === 'rebuilt' || sig !== lastSig) still = 0; else still += 5000;
      lastSig = sig;
      if (still === 5000 || still === 15000) await win.webContents.executeJavaScript(`window.kxUnstick ? kxUnstick() : ""`, true).catch(() => '');
      if (still >= 30000) {
        still = 0; lastSig = '';
        await win.webContents.executeJavaScript(`window.kxRebuild ? kxRebuild() : ""`, true).catch(() => '');
      }
    };
    entry.kick = setInterval(kick, 5000);
    win.webContents.once('did-finish-load', () => setTimeout(kick, 3000));
    report();
  }
  function stopSrc(id) {
    const e = srcs.get(id); if (!e) return;
    srcs.delete(id); statuses.delete(id); failed.delete(id);
    clearInterval(e.kick);
    if (rec && !rec.isDestroyed()) rec.webContents.executeJavaScript(`KXR.stop(${J(id)})`).catch(() => {});
    if (!e.win.isDestroyed()) e.win.destroy();
  }
  function restartAll() { for (const id of [...srcs.keys()]) stopSrc(id); cfgKey = ''; sync(); }

  /* Relais à la demande : une POV n'est lue en arrière-plan que si une source /pov (OBS, Streamlabs, aperçu de l'admin)
     l'a demandée il y a moins de 90 s, ou la reçoit en ce moment. Application ouverte sans OBS : rien ne tourne pour rien. */
  const demand = new Map(); // id joueur -> dernière demande d'un overlay
  const DEMAND_MS = 90000;
  const inDemand = id => Date.now() - (demand.get(id) || 0) < DEMAND_MS || ((statuses.get(id) || {}).cons || 0) > 0;
  // POV capturées : celles du relais (joueurs affectés aux emplacements POV et demandés) et celles du replay (« POV enregistrées »)
  function wanted(st) {
    const ok = p => !!sourceKey(p);
    const slotIds = new Set((st.pov.slots || []).filter(Boolean));
    const relay = st.pov.relay !== false ? st.players.filter(p => slotIds.has(p.id) && ok(p) && inDemand(p.id)).map(p => p.id) : [];
    const c = st.povrec || {};
    let replay = [];
    if (c.enabled) {
      if (c.who === 'all') replay = st.players.filter(ok).map(p => p.id);
      else {
        const L = (st.pov.layouts || []).find(l => l.id === st.pov.live) || (st.pov.layouts || [])[0];
        const slots = new Set(((L && L.items) || []).filter(i => i.kind === 'pov').map(i => i.slot));
        const ids = [...slots].map(s => (st.pov.slots || [])[s]).filter(Boolean);
        replay = st.players.filter(p => ids.includes(p.id) && ok(p)).map(p => p.id);
      }
    }
    const rep = new Set(replay);
    // Les POV à l'écran passent en premier si on dépasse le maximum
    const order = [...new Set([...relay, ...replay])].slice(0, MAX);
    return order.map(id => ({ p: st.players.find(x => x.id === id), replay: rep.has(id) }));
  }
  function sync() {
    if (destroyed) return;
    const st = server.getState(), c = cfg();
    const k = c.key + '|' + c.seconds;
    if (k !== cfgKey) { // qualité changée : tout est relancé ; durée : appliquée à l'enregistreur
      const qualityChanged = cfgKey && cfgKey.split('|')[0] !== c.key;
      cfgKey = k;
      if (rec && !rec.isDestroyed()) recJs(`KXR.setSeconds(${c.seconds})`, false).catch(() => {});
      if (qualityChanged) { for (const id of [...srcs.keys()]) stopSrc(id); }
    }
    const want = wanted(st), ids = new Set(want.map(w => w.p.id));
    for (const id of [...srcs.keys()]) if (!ids.has(id)) stopSrc(id);
    for (const { p, replay } of want) {
      let e = srcs.get(p.id);
      if (e && e.key !== sourceKey(p) + '|' + c.key) { stopSrc(p.id); e = null; }
      if (!e) { startSrc(p, replay); continue; }
      if (e.replay !== replay) { // replay activé / désactivé : la capture (et le relais) continue
        e.replay = replay;
        if (e.ready) recJs(`KXR.setReplay(${J(p.id)}, ${J(replay)})`, false).catch(() => {});
      }
      const a = audioOf(p), ak = J(a);
      if (e.audioKey !== ak && e.ready) { // gain ou plafond changé : appliqué tout de suite au limiteur
        e.audioKey = ak;
        recJs(`KXR.audio(${J(p.id)}, ${a.gain}, ${a.ceil})`, false).catch(() => {});
      }
    }
    if (!srcs.size && rec && !rec.isDestroyed()) { rec.destroy(); rec = null; } // plus rien à capturer : on libère tout
    report();
  }
  let syncT;
  // Gain et plafond s'appliquent sans attendre (curseurs en direct) ; le reste est regroupé
  server.on('state', () => { clearTimeout(syncT); syncT = setTimeout(sync, 120); });
  setTimeout(sync, 1500);
  setInterval(sync, 15000); // libère les POV plus demandées par aucun overlay

  // Relais : réponse WebRTC à l'offre d'un overlay /pov (cid : n° de l'overlay, preview : aperçu de l'admin, image allégée)
  async function relayOffer(id, cid, sdp, opts = {}) {
    demand.set(id, Date.now());
    let e = srcs.get(id);
    if (!e) { sync(); e = srcs.get(id); } // première demande : la lecture démarre, l'overlay redemande dans 2 s
    if (!e) throw Object.assign(new Error('POV non relayée'), { code: 404 });
    if (!e.ready) throw Object.assign(new Error('POV en cours de démarrage'), { code: 409 });
    const r = await recJs(`KXR.answer(${J(id)}, ${J(cid)}, ${J(sdp)}, ${J({ preview: !!opts.preview })})`, false);
    if (!r || r.error) throw Object.assign(new Error((r && r.error) || 'relais indisponible'), { code: 409 });
    return r.sdp;
  }
  function relayClose(cid) { if (rec && !rec.isDestroyed()) rec.webContents.executeJavaScript(`KXR.close(${J(cid)})`, false).catch(() => {}); }

  // Les `seconds` dernières secondes d'un joueur, en MP4
  function clip(id, seconds) {
    const e = srcs.get(id);
    if (!e || !e.replay) return Promise.reject(new Error('cette POV n’est pas enregistrée'));
    const req = ++reqN;
    return new Promise((ok, ko) => {
      const t = setTimeout(() => { clipWait.delete(req); ko(new Error('l’enregistreur ne répond pas')); }, 15000);
      clipWait.set(req, r => { clearTimeout(t); r.buf ? ok({ buf: Buffer.from(r.buf), ...r.meta }) : ko(new Error(r.meta.error || 'clip impossible')); });
      recJs(`KXR.clip(${J(id)}, ${Number(seconds) || 30}, ${req})`, false).catch(e => { clearTimeout(t); clipWait.delete(req); ko(e); });
    });
  }

  function destroy() {
    destroyed = true;
    for (const id of [...srcs.keys()]) stopSrc(id);
    if (rec && !rec.isDestroyed()) rec.destroy();
  }
  return { clip, destroy, relayOffer, relayClose, recording: id => !!(srcs.get(id) && srcs.get(id).replay) };
};
