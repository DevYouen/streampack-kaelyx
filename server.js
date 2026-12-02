// Streampack Kaelyx — serveur local sans dépendance (Node 22+ pour Twitch)
// Lancer : node server.js   puis ouvrir http://localhost:3000/admin
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // HOST=0.0.0.0 pour piloter depuis un téléphone du même réseau
const ROOT = path.join(__dirname, 'public');
// Dans l'application de bureau, les données et les fichiers perso vivent hors du dossier d'installation :
// une mise à jour remplace le code sans jamais toucher à l'état, au token Twitch ni aux photos.
const DATA_DIR = process.env.KX_DATA_DIR || path.join(__dirname, 'data');
const USER_DIR = process.env.KX_USER_DIR || ''; // dossier perso : photos/ et sounds/ (prioritaires sur ceux fournis)
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
const DATA = path.join(DATA_DIR, 'state.json');
const BACKUP = path.join(DATA_DIR, 'state.backup.json');
const crypto = require('crypto');

// Valeurs par défaut : complètent un état incomplet (vieux fichier, import partiel) pour que les overlays ne plantent pas
const SCENE = { kicker: '', title: '', subtitle: '', endAt: 0, next: '' };
const DEFAULTS = {
  settings: { teamName: 'KAELYX', teamSub: 'ESPORT', logo: '/logo/logo.svg', tagline: '',
    socials: { x: '', twitch: '', tiktok: '', instagram: '', youtube: '', discord: '', site: '' }, alertDuration: 6, neon: true, globalKeys: true,
    twitch: { channel: '', clientId: '', chatHide: 0, hideCommands: true, ignore: ['nightbot', 'streamelements', 'streamlabs', 'moobot', 'fossabot'],
      alerts: { follow: true, sub: true, gift: true, bits: true, raid: true } } },
  players: [],
  scenes: {
    starting: { ...SCENE, kicker: 'Le live commence', title: 'Starting soon' },
    brb: { ...SCENE, kicker: 'Petite pause', title: 'On revient' },
    ending: { ...SCENE, kicker: "Merci d'avoir suivi", title: 'Stream terminé' },
    tech: { ...SCENE, kicker: 'Problème technique', title: 'On règle ça' },
    chatting: { ...SCENE, kicker: 'En direct', title: 'Just chatting', chat: true }
  },
  lowerthird: { visible: false, name: '', title: '', autoHide: 8, showAt: 0 },
  ticker: { visible: false, speed: 60, items: [] },
  scoreboard: { visible: false, mode: 'classement', event: '', game: 1, games: 6, rows: [],
    vs: { a: '', b: '', scoreA: 0, scoreB: 0, label: 'BO3', logoA: '', logoB: '' } },
  // Programme de la soirée (/programme) : une ligne par match
  schedule: { title: 'Programme', kicker: 'Ce soir', items: [] },
  // Sponsors (/sponsors, et dans le ticker si inTicker) : logos qui défilent
  sponsors: { visible: false, inTicker: false, title: 'Partenaires', every: 6, items: [] },
  // Barre d'objectif (/objectif, scènes, ticker) ; kind : subs | follows | bits | manuel (compté automatiquement via Twitch, sauf manuel)
  goal: { visible: false, label: 'Objectif subs', kind: 'subs', current: 0, target: 50, inTicker: false, inScenes: false },
  // Sondage par le chat (/sondage) : les viewers tapent 1, 2, 3 ou 4 ; un vote par compte ; duration en secondes (0 = sans limite)
  poll: { visible: false, question: '', options: ['Oui', 'Non'], votes: [0, 0], open: false, duration: 60, endAt: 0 },
  // Message du chat mis à l'écran (/message)
  chatpin: { visible: false, user: '', color: '', badges: [], parts: [], at: 0, hide: 12 },
  // Joueur du match (/mvp)
  mvp: { visible: false, player: '', title: 'Joueur du match', stats: [{ label: 'Élims', value: '' }, { label: 'Dégâts', value: '' }, { label: 'Classement', value: '' }] },
  // Arbre de tournoi (/tournoi) : size équipes (4, 8 ou 16), size - 1 matchs ; seuls les noms du 1er tour sont saisis
  bracket: { title: 'Tournoi', size: 8, matches: [] },
  // Replay des POV (application de bureau) : les `seconds` dernières secondes de chaque POV, rejouées dans /pov
  // who : 'slots' (POV à l'écran) | 'all' (tous les joueurs) ; save : copie MP4 dans Documents\…\replays
  // quality : '720' | '720-60' | '1080' | '1080-60' (image capturée, aussi celle du relais des POV vers /pov)
  povrec: { enabled: false, seconds: 30, quality: '720', who: 'slots', slow: false, sound: true, volume: 80, save: false },
  // Desk caster : 1 à 3 casters, plein écran (/caster) ou petites cams sur le jeu (/caster/pip)
  casters: { kicker: 'Desk', title: 'Analyse', showScore: true, pipPos: 'tr', pipSize: 'm', list: [] },
  // Cadre webcam seul (/cam) : la source OBS fait la taille du cadre
  camframe: { w: 640, h: 360, name: '', sub: '' },
  // POV joueurs (/pov) : mises en page libres (éditeur glisser-déposer) + joueurs affectés aux emplacements
  // relay : l'application de bureau lit les POV et les envoie à /pov avec le son limité (plafond en dB garanti)
  pov: { visible: true, live: 'duo', audio: 'main', transition: 'logo', stingLen: 'court', relay: true, slots: [], layouts: [] }
};
// Son de la POV : povGain (dB, -30 à +12) puis limiteur à povCeil (dBFS, -60 à 0 : niveau maximum jamais dépassé) ; povMute : coupé
const PLAYER = { id: '', pseudo: '', role: 'Joueur', game: '', photo: '', twitch: '', x: '',
  camVisible: true, camPos: 'bl', camSize: 'm', showTag: true, showTicker: false, showSocial: true,
  povSource: 'twitch', povChannel: '', povVdo: '', povGain: 0, povCeil: -12, povMute: false };
// POV : 'twitch' (live du joueur : povChannel, sinon champ twitch), 'vdo' (envoi direct VDO.Ninja, identifiant povVdo) ou 'obs' (trou transparent)
// Élément d'une mise en page POV, en pixels du 1920 × 1080. kind : pov | plate | cam | logo ; slot : n° de POV (0 = principale)
const POV_ITEM = { id: '', kind: 'pov', slot: 0, x: 0, y: 0, w: 480, h: 270 };
const SCHED_ITEM = { time: '', label: '', sub: '' };
const MATCH = { a: '', b: '', sa: 0, sb: 0, done: false };
const STAT = { label: '', value: '' };
const SPONSOR = { name: '', logo: '' };
const POV_LAYOUT = { id: '', name: 'Mise en page', bg: true, items: [] }; // bg : fond animé derrière les POV
const it = (kind, slot, x, y, w, h) => ({ id: kind + slot + '-' + x + '-' + y, kind, slot, x, y, w, h });
const POV_PRESETS = [
  { id: 'solo', name: 'Solo', items: [it('pov', 0, 0, 0, 1920, 1080), it('plate', 0, 48, 960, 620, 72), it('logo', 0, 1792, 32, 96, 96)] },
  { id: 'duo', name: 'Duo (grande + petite)', items: [it('pov', 0, 0, 0, 1920, 1080), it('pov', 1, 1392, 48, 480, 270),
    it('plate', 1, 1392, 318, 480, 48), it('plate', 0, 48, 960, 620, 72), it('logo', 0, 48, 48, 96, 96)] },
  { id: 'cote', name: 'Côte à côte', items: [it('pov', 0, 0, 270, 960, 540), it('pov', 1, 960, 270, 960, 540),
    it('plate', 0, 24, 834, 560, 64), it('plate', 1, 1336, 834, 560, 64), it('logo', 0, 912, 120, 96, 96)] },
  { id: 'quatuor', name: 'Quatuor (2 × 2)', items: [it('pov', 0, 0, 0, 960, 540), it('pov', 1, 960, 0, 960, 540),
    it('pov', 2, 0, 540, 960, 540), it('pov', 3, 960, 540, 960, 540),
    it('plate', 0, 16, 468, 460, 56), it('plate', 1, 976, 468, 460, 56), it('plate', 2, 16, 1008, 460, 56), it('plate', 3, 976, 1008, 460, 56),
    it('logo', 0, 912, 492, 96, 96)] }
];
const clampN = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v) || 0)));
const clampHalf = (v, a, b) => Math.min(b, Math.max(a, Math.round((Number(v) || 0) * 2) / 2)); // pas de 0,5 (dB)
const ROW = { name: '', elims: 0, points: 0 };
const CASTER = { name: '', handle: '', role: 'Caster' };

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function fill(def, v) {
  if (Array.isArray(def)) return Array.isArray(v) ? v : def.slice();
  if (!isObj(def)) return v === undefined || v === null || typeof v !== typeof def ? def : v;
  const out = isObj(v) ? { ...v } : {};
  for (const k of Object.keys(def)) out[k] = fill(def[k], out[k]);
  return out;
}
function normalize(s) {
  const out = fill(DEFAULTS, s);
  out.players = out.players.filter(isObj).map(raw => {
    const p = fill(PLAYER, raw);
    // Ancien réglage (volume 0 à 100 %) : converti une fois en gain équivalent, en dB
    if (raw.povGain === undefined && typeof raw.povVolume === 'number') {
      if (raw.povVolume > 0) p.povGain = clampHalf(20 * Math.log10(raw.povVolume / 100), -30, 12);
      else p.povMute = true;
    }
    delete p.povVolume;
    return p;
  }).filter(p => p.id);
  out.scoreboard.rows = out.scoreboard.rows.filter(isObj).map(r => fill(ROW, r));
  out.casters.list = out.casters.list.filter(isObj).map(c => fill(CASTER, c)).slice(0, 3);
  out.ticker.items = out.ticker.items.map(x => String(x ?? ''));
  const pv = out.pov;
  if (!pv.layouts.length) pv.layouts = JSON.parse(JSON.stringify(POV_PRESETS));
  pv.layouts = pv.layouts.filter(isObj).map(l => {
    const L = fill(POV_LAYOUT, l);
    L.items = L.items.filter(isObj).map(i => {
      const I = fill(POV_ITEM, i);
      if (!['pov', 'plate', 'cam', 'logo'].includes(I.kind)) I.kind = 'pov';
      I.slot = clampN(I.slot, 0, 7);
      I.w = clampN(I.w, 16, 1920); I.h = clampN(I.h, 16, 1080);
      I.x = clampN(I.x, -I.w + 16, 1920 - 16); I.y = clampN(I.y, -I.h + 16, 1080 - 16);
      return I;
    }).slice(0, 40);
    return L;
  }).filter(l => l.id).slice(0, 30);
  if (!pv.layouts.some(l => l.id === pv.live)) pv.live = pv.layouts[0]?.id || '';
  pv.slots = pv.slots.map(s => String(s ?? '')).slice(0, 8);
  out.schedule.items = out.schedule.items.filter(isObj).map(i => fill(SCHED_ITEM, i)).slice(0, 30);
  out.sponsors.items = out.sponsors.items.filter(isObj).map(i => fill(SPONSOR, i)).slice(0, 24);
  out.sponsors.every = clampN(out.sponsors.every, 2, 60);
  if (!['subs', 'follows', 'bits', 'manuel'].includes(out.goal.kind)) out.goal.kind = 'subs';
  const po = out.poll;
  po.options = po.options.map(o => String(o ?? '').slice(0, 60)).slice(0, 4); while (po.options.length < 2) po.options.push('');
  po.votes = po.options.map((_, i) => clampN(po.votes[i], 0, 1e6)); po.duration = clampN(po.duration, 0, 3600);
  out.chatpin.parts = out.chatpin.parts.filter(isObj).map(p => ({ t: String(p.t ?? '').slice(0, 500), e: /^[\w-]{1,40}$/.test(p.e || '') ? p.e : '' })).slice(0, 200);
  out.chatpin.badges = out.chatpin.badges.map(String).slice(0, 4); out.chatpin.hide = clampN(out.chatpin.hide, 0, 120);
  out.mvp.stats = out.mvp.stats.filter(isObj).map(s => fill(STAT, s)).slice(0, 4);
  const br = out.bracket; br.size = [4, 8, 16].includes(Number(br.size)) ? Number(br.size) : 8;
  br.matches = Array.from({ length: br.size - 1 }, (_, i) => { const m = fill(MATCH, isObj(br.matches[i]) ? br.matches[i] : {}); m.sa = clampN(m.sa, 0, 99); m.sb = clampN(m.sb, 0, 99); return m; });
  out.goal.current = clampN(out.goal.current, 0, 1e7); out.goal.target = clampN(out.goal.target, 1, 1e7);
  const pr = out.povrec; pr.seconds = clampN(pr.seconds, 10, 60); pr.volume = clampN(pr.volume, 0, 100);
  if (!['720', '720-60', '1080', '1080-60'].includes(String(pr.quality))) pr.quality = '720'; pr.quality = String(pr.quality);
  if (!['slots', 'all'].includes(pr.who)) pr.who = 'slots';
  if (!['main', 'none', 'all'].includes(pv.audio)) pv.audio = 'main';
  if (!['logo', 'sweep', 'fade', 'none'].includes(pv.transition)) pv.transition = 'logo';
  if (!['normal', 'court', 'eclair'].includes(pv.stingLen)) pv.stingLen = 'court';
  for (const p of out.players) {
    if (!['twitch', 'vdo', 'obs'].includes(p.povSource)) p.povSource = 'twitch';
    p.povGain = clampHalf(p.povGain, -30, 12);
    p.povCeil = clampHalf(p.povCeil, -60, 0);
    // Identifiant VDO.Ninja propre au joueur, impossible à deviner (quiconque le connaît peut voir son écran)
    if (!/^[a-z0-9]{12,40}$/.test(p.povVdo)) p.povVdo = 'kx' + crypto.randomBytes(9).toString('hex');
  }
  return out;
}

/* ---------- Mot de passe admin ----------
   Seule l'empreinte scrypt est stockée (le code est public) : le mot de passe lui-même n'apparaît nulle part.
   Mot de passe par défaut : donné par le mainteneur. Chaque caster peut le changer dans Admin > Réglages
   (enregistré dans data/auth.json, qui contient aussi les sessions ouvertes). */
const DEFAULT_HASH = 'scrypt$16384$8$1$2rD/O0x7t+mL++SJ5RSDFQ==$M5W/1N3vRTiG90lkCpF/ScpQW3LKip3MMVm735z2oiM=';
const AUTH = path.join(DATA_DIR, 'auth.json');
const SESSION_DAYS = 1; // le jeton ne vit que dans la page ouverte de l'admin : mot de passe redemandé à chaque connexion
let auth = { hash: '', sessions: {} };
try { auth = { ...auth, ...JSON.parse(fs.readFileSync(AUTH, 'utf8')) }; } catch {}
const saveAuth = () => { try { fs.writeFileSync(AUTH, JSON.stringify(auth, null, 2)); } catch (e) { console.error('  auth.json :', e.message); } };
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
if (!/^[a-f0-9]{24}$/.test(auth.deckKey || '')) { auth.deckKey = crypto.randomBytes(12).toString('hex'); saveAuth(); }

function scrypt(pass, salt, N = 16384, r = 8, p = 1) {
  return new Promise((ok, ko) => crypto.scrypt(String(pass), salt, 32, { N, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? ko(e) : ok(k)));
}
async function hashPassword(pass) {
  const salt = crypto.randomBytes(16);
  return `scrypt$16384$8$1$${salt.toString('base64')}$${(await scrypt(pass, salt)).toString('base64')}`;
}
async function checkPassword(pass) {
  const [, N, r, p, salt, hash] = (auth.hash || DEFAULT_HASH).split('$');
  const want = Buffer.from(hash, 'base64');
  const got = await scrypt(pass, Buffer.from(salt, 'base64'), +N, +r, +p);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
function newSession() {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  for (const [k, exp] of Object.entries(auth.sessions)) if (exp < now) delete auth.sessions[k]; // ménage
  auth.sessions[sha(token)] = now + SESSION_DAYS * 864e5;
  saveAuth();
  return token;
}
function loggedIn(req) {
  const t = req.headers['x-kx-token'];
  if (!t || typeof t !== 'string') return false;
  const exp = auth.sessions[sha(t)];
  return !!exp && exp > Date.now();
}
// Anti-forçage : après 5 essais ratés, attente qui double (1 min, 2 min… jusqu'à 15 min), par adresse
const fails = new Map();
function blockedFor(ip) { const f = fails.get(ip); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; }
function failed(ip) {
  const f = fails.get(ip) || { n: 0, until: 0 };
  f.n++;
  if (f.n >= 5) f.until = Date.now() + Math.min(60e3 * 2 ** (f.n - 5), 15 * 60e3);
  fails.set(ip, f);
}
const wait = ms => new Promise(r => setTimeout(r, ms));

let state;
try {
  const raw = fs.readFileSync(DATA, 'utf8');
  state = normalize(JSON.parse(raw));
  fs.writeFileSync(BACKUP, raw); // copie de l'état au démarrage (au cas où un import tourne mal)
} catch (e) {
  console.error('  state.json illisible (' + e.message + ') : démarrage avec les valeurs par défaut.');
  state = normalize({});
}
state.rev = Date.now(); // numéro de version (croissant même après redémarrage) : empêche deux admins de s'écraser
const clients = new Set();
const meterClients = new Set(); // pages de l'admin : seules à recevoir les vu-mètres (10 / s), pas les overlays d'OBS
// Sources OBS ouvertes (overlays chargés dans OBS) : l'admin affiche lesquelles sont connectées et lesquelles sont à l'antenne
const obsSources = new Map(); // res -> { cid, path, active, visible }
let presenceTimer;
const presence = () => [...obsSources.values()].map(({ path, active, visible }) => ({ path, active, visible }));
function presenceChanged() { clearTimeout(presenceTimer); presenceTimer = setTimeout(() => broadcast('presence', presence()), 150); }
let updater = null; // { status(), check(manual), install() } quand le serveur tourne dans l'application de bureau
const twitch = require('./twitch')({ dataDir: DATA_DIR, getConfig: () => state.settings.twitch, broadcast: (e, d) => {
  if (e === 'trigger' && d && d.kind === 'alert') goalCount(d);
  if (e === 'chat' && d && pollVote(d)) return; // un vote (« 1 », « 2 »…) ne s'affiche pas dans le chat à l'écran
  broadcast(e, d);
} });
const obs = require('./obs')({ dataDir: DATA_DIR, broadcast: (e, d) => broadcast(e, d), port: PORT });

// Sondage : un vote par compte Twitch, comptes envoyés aux overlays au plus 3 fois par seconde
let pollVoters = new Set(), pollT = null;
function pollVote(m) {
  const po = state.poll; if (!po.open) return false;
  const txt = (m.parts || []).map(p => p.t).join('').trim();
  const n = /^!?([1-4])$/.exec(txt); if (!n) return false;
  const i = +n[1] - 1; if (i >= po.options.length || !po.options[i]) return false;
  if (!pollVoters.has(m.login)) { pollVoters.add(m.login); po.votes[i] += 1; if (!pollT) pollT = setTimeout(() => { pollT = null; commit(); }, 300); }
  return true;
}
setInterval(() => { const po = state.poll; if (po.open && po.endAt && Date.now() >= po.endAt) { po.open = false; commit(); } }, 1000);

// Modification faite par le serveur lui-même (raccourci, Stream Deck, objectif) : nouvelle version, sauvegarde, envoi à tous
function commit() { state.rev += 1; save(); broadcast('state', state); }
function goalCount(a) {
  const g = state.goal, n = Math.max(1, Number(a.amount) || 1);
  const add = g.kind === 'subs' ? (a.type === 'sub' ? 1 : a.type === 'gift' ? n : 0)
    : g.kind === 'follows' ? (a.type === 'follow' ? 1 : 0) : g.kind === 'bits' ? (a.type === 'bits' ? (Number(a.amount) || 0) : 0) : 0;
  if (add > 0) { g.current = Math.min(1e7, g.current + add); commit(); }
}

/* ---------- Actions rapides : raccourcis clavier globaux (application de bureau) et Stream Deck ----------
   Mêmes effets que les boutons de la Régie. arg : identifiant de joueur, de mise en page, type d'alerte… */
const ltShown = l => l.visible && (!(Number(l.autoHide) > 0) || Date.now() - (Number(l.showAt) || 0) < l.autoHide * 1000);
const ACTIONS = {
  stinger: () => broadcast('trigger', { kind: 'stinger', at: Date.now() }),
  'pov-sting': () => broadcast('trigger', { kind: 'pov-sting', at: Date.now() }),
  lowerthird: () => { const l = state.lowerthird, on = ltShown(l); l.visible = !on; if (!on) l.showAt = Date.now(); commit(); },
  'lowerthird-show': () => { state.lowerthird.visible = true; state.lowerthird.showAt = Date.now(); commit(); },
  'lowerthird-hide': () => { state.lowerthird.visible = false; commit(); },
  'lt-player': id => {
    const p = state.players.find(x => x.id === id) || state.players[Number(id) - 1]; if (!p) return false;
    Object.assign(state.lowerthird, { name: p.pseudo, title: [p.role, (state.settings.teamName + ' ' + state.settings.teamSub).trim()].filter(Boolean).join(' · '), visible: true, showAt: Date.now() });
    commit();
  },
  ticker: () => { state.ticker.visible = !state.ticker.visible; commit(); },
  scoreboard: () => { state.scoreboard.visible = !state.scoreboard.visible; commit(); },
  pov: () => { state.pov.visible = !state.pov.visible; commit(); },
  sponsors: () => { state.sponsors.visible = !state.sponsors.visible; commit(); },
  goal: () => { state.goal.visible = !state.goal.visible; commit(); },
  'goal-plus': () => { state.goal.current += 1; commit(); },
  'goal-minus': () => { state.goal.current = Math.max(0, state.goal.current - 1); commit(); },
  'score-a': () => { state.scoreboard.vs.scoreA += 1; commit(); },
  'score-b': () => { state.scoreboard.vs.scoreB += 1; commit(); },
  'pov-main': id => {
    const p = state.players.find(x => x.id === id) || state.players[Number(id) - 1]; if (!p) return false;
    const sl = state.pov.slots, at = sl.indexOf(p.id);
    if (at === 0) return;
    if (at > 0) [sl[0], sl[at]] = [sl[at], sl[0]]; else { sl.unshift(p.id); sl.length = Math.min(sl.length, 8); }
    commit();
  },
  'pov-layout': id => { if (!state.pov.layouts.some(l => l.id === id)) return false; state.pov.live = id; commit(); },
  alert: type => {
    const amount = { sub: 3, gift: 5, bits: 500, raid: 42, don: 10 }[type] || 0;
    broadcast('trigger', { kind: 'alert', type: ['follow', 'sub', 'gift', 'bits', 'raid', 'don'].includes(type) ? type : 'follow', user: 'Viewer', amount, at: Date.now() });
  },
  'poll-start': () => {
    const po = state.poll; pollVoters = new Set();
    po.votes = po.options.map(() => 0); po.open = true; po.visible = true; po.endAt = po.duration ? Date.now() + po.duration * 1000 : 0; commit();
  },
  'poll-stop': () => { state.poll.open = false; state.poll.endAt = 0; commit(); },
  poll: () => { state.poll.visible = !state.poll.visible; commit(); },
  mvp: () => { state.mvp.visible = !state.mvp.visible; commit(); },
  replay: () => { obs.play({ slow: false }).catch(e => broadcast('toast', { error: e.message })); },
  'replay-slow': () => { obs.play({ slow: true }).catch(e => broadcast('toast', { error: e.message })); },
  'replay-stop': () => { obs.stop(); },
  // Replay d'une POV : arg = identifiant ou n° du joueur (comme « Mettre en grand »), sans arg = POV principale
  'replay-pov': arg => povReplay(arg, !!state.povrec.slow),
  'replay-pov-slow': arg => povReplay(arg, true),
  'replay-pov-stop': () => { povEnd(true); },
  count: arg => { // ex. starting-5 : compte à rebours de 5 min sur Starting soon ; starting-0 : arrêt
    const [k, m] = String(arg || '').split('-'); const sc = state.scenes[k]; if (!sc) return false;
    const min = Number(m) || 0; sc.endAt = min ? Date.now() + min * 60000 : 0; sc.startAt = Date.now(); commit();
  }
};
function doAction(name, arg) { const f = ACTIONS[name]; if (!f) return false; return f(arg) !== false; }

/* ---------- Replay des POV ----------
   L'enregistrement tourne dans l'application de bureau (electron/povrec.js, branché par setPovRec) ; ici : clips et lecture. */
let povrec = null;                                   // { clip(id, seconds) -> Promise<{ buf, duration }> }
// Dans l'application de bureau, le relais est annoncé dès le démarrage : un overlay qui se connecte avant qu'il soit prêt
// attend (lecteur muet) au lieu de jouer le son sans limiteur
let povStatus = { supported: !!process.env.KX_DESKTOP, list: [], playing: null };
const povClips = new Map();                          // n° -> { buf, at }
let povEndT = null;
// Envoyé seulement quand quelque chose change (l'application rafraîchit l'état chaque seconde)
let povSent = '';
const povSend = () => { const j = JSON.stringify(povStatus); if (j === povSent) return; povSent = j; broadcast('povrec', povStatus); };
function povPlayer(arg) {
  const P = state.players;
  if (arg === undefined || arg === null || arg === '' || arg === 'main') return P.find(p => p.id === state.pov.slots[0]);
  return P.find(p => p.id === arg) || P[Number(arg) - 1];
}
async function povReplay(arg, slow) {
  if (!povrec) return broadcast('toast', { error: 'Replay des POV : disponible dans l’application de bureau' });
  if (!state.povrec.enabled) return broadcast('toast', { error: 'Replay des POV désactivé (Admin › Interactif)' });
  const p = povPlayer(arg);
  if (!p) return broadcast('toast', { error: 'Replay : aucun joueur sur cette POV' });
  if (povStatus.busy) return; // un clip est déjà en préparation
  povStatus.busy = p.id; povSend();
  try {
    const c = await povrec.clip(p.id, state.povrec.seconds);
    const id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    povClips.set(id, { buf: c.buf, at: Date.now() });
    while (povClips.size > 4) povClips.delete(povClips.keys().next().value); // mémoire : les 4 derniers clips
    const rate = slow ? 0.5 : 1, length = c.duration / rate;
    povStatus.playing = { id: p.id, pseudo: p.pseudo, slow, until: Date.now() + length * 1000 + 2500 };
    broadcast('trigger', { kind: 'replay-pov', clip: `/povrec/clip/${id}.mp4`, player: p.id, pseudo: p.pseudo, slow, duration: c.duration,
      sound: !!state.povrec.sound, volume: state.povrec.volume, at: Date.now() });
    clearTimeout(povEndT); povEndT = setTimeout(() => povEnd(false), length * 1000 + 2500);
    if (state.povrec.save) povSave(c.buf, p);
  } catch (e) {
    broadcast('toast', { error: `Replay de ${p.pseudo} : ${e.message}` });
  }
  povStatus.busy = null; povSend();
}
function povEnd(stop) {
  clearTimeout(povEndT);
  if (stop && povStatus.playing) broadcast('trigger', { kind: 'replay-pov-stop', at: Date.now() });
  povStatus.playing = null; povSend();
}
// Copie du clip dans Documents\Streampack Kaelyx\replays (réglage « Garder une copie »)
function povSave(buf, p) {
  const dir = path.join(USER_DIR || DATA_DIR, 'replays');
  const d = new Date(), z = n => String(n).padStart(2, '0');
  const name = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}h${z(d.getMinutes())}m${z(d.getSeconds())}_${fileSlug(p.pseudo) || 'pov'}.mp4`;
  fs.mkdir(dir, { recursive: true }, () => fs.writeFile(path.join(dir, name), buf, e => { if (e) console.error('  Replay non enregistré :', e.message); }));
}
// Clip MP4 (avec Range : le lecteur vidéo de l'overlay demande le fichier par morceaux)
function sendClip(req, res, id) {
  const c = povClips.get(id);
  if (!c) return send(res, 404, 'Introuvable', 'text/plain; charset=utf-8');
  const size = c.buf.length, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    let a = m[1] === '' ? size - Number(m[2]) : Number(m[1]), b = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
    a = Math.max(0, a); b = Math.min(size - 1, b);
    if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Length': b - a + 1, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
    return res.end(c.buf.subarray(a, b + 1));
  }
  res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
  res.end(c.buf);
}

// Réglages enregistrés (configurations par événement) : data/presets.json
const PRESETS = path.join(DATA_DIR, 'presets.json');
const readPresets = () => { try { const o = JSON.parse(fs.readFileSync(PRESETS, 'utf8')); return isObj(o) ? o : {}; } catch { return {}; } };
const fileSlug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.webm': 'video/webm', '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
};

// Pages "propres" -> fichiers
const ROUTES = [
  [/^\/admin\/?$/, 'admin/index.html'],
  [/^\/p\/[^/]+\/?$/, 'overlays/player.html'],
  [/^\/scene\/[a-z]+\/?$/, 'overlays/scene.html'],
  [/^\/lowerthird\/?$/, 'overlays/lowerthird.html'],
  [/^\/ticker\/?$/, 'overlays/ticker.html'],
  [/^\/scoreboard\/?$/, 'overlays/scoreboard.html'],
  [/^\/alerts\/?$/, 'overlays/alerts.html'],
  [/^\/stinger\/?$/, 'overlays/stinger.html'],
  [/^\/roster\/?$/, 'overlays/roster.html'],
  [/^\/cam\/?$/, 'overlays/cam.html'],
  [/^\/pov\/?$/, 'overlays/pov.html'],
  [/^\/programme\/?$/, 'overlays/programme.html'],
  [/^\/sponsors\/?$/, 'overlays/sponsors.html'],
  [/^\/objectif\/?$/, 'overlays/objectif.html'],
  [/^\/sondage\/?$/, 'overlays/sondage.html'],
  [/^\/message\/?$/, 'overlays/message.html'],
  [/^\/mvp\/?$/, 'overlays/mvp.html'],
  [/^\/tournoi\/?$/, 'overlays/tournoi.html'],
  [/^\/replay\/?$/, 'overlays/replay.html'],
  [/^\/caster(\/pip)?\/?$/, 'overlays/caster.html'],
  [/^\/chat\/?$/, 'overlays/chat.html'],
  [/^\/twitch-auth\/?$/, 'twitch-auth.html']
];

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function broadcast(event, data) {
  if (event === 'state' && typeof module.exports.emit === 'function') module.exports.emit('state', data);
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) { try { c.write(msg); } catch { clients.delete(c); } }
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { rev, ...data } = state;
    const json = JSON.stringify(data, null, 2);
    fs.writeFile(DATA + '.tmp', json, err => {
      if (err) return console.error('  Sauvegarde impossible :', err.message);
      // Sous Windows, le renommage échoue si state.json est ouvert ailleurs (antivirus, OneDrive…) : écriture directe
      fs.rename(DATA + '.tmp', DATA, e => {
        if (e) fs.writeFile(DATA, json, e2 => { if (e2) console.error('  Sauvegarde impossible :', e2.message); });
      });
    });
  }, 300);
}

function readBody(req) {
  return new Promise((ok, ko) => {
    let b = '';
    req.on('data', d => { b += d; if (b.length > 5e6) { ko(new Error('trop gros')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ko(e); } });
    req.on('error', ko);
  });
}

function listPhotos() {
  const dirs = [path.join(ROOT, 'photos')];
  if (USER_DIR) dirs.unshift(path.join(USER_DIR, 'photos'));
  const out = new Set();
  for (const dir of dirs) {
    try { for (const f of fs.readdirSync(dir)) if (/\.(png|jpe?g|webp|gif)$/i.test(f)) out.add('/photos/' + f); } catch {}
  }
  return [...out];
}

// /photos/... et /sounds/... : d'abord le dossier perso, puis les fichiers fournis avec le pack
function userFile(p) {
  if (!USER_DIR || !/^\/(photos|sounds|logos)\//.test(p)) return null;
  const base = path.join(USER_DIR, p.split('/')[1]);
  const file = path.normalize(path.join(USER_DIR, p));
  if (!file.startsWith(base + path.sep)) return null;
  try { return fs.statSync(file).isFile() ? file : null; } catch { return null; }
}

// Une requête qui plante ne doit jamais arrêter le serveur pendant le stream
const server = http.createServer((req, res) => {
  handle(req, res).catch(err => {
    console.error('  Erreur sur ' + req.url + ' :', err.message);
    try { if (!res.headersSent) send(res, 500, { error: 'erreur serveur' }); else res.end(); } catch {}
  });
});

async function handle(req, res) {
  let url, p;
  try { url = new URL(req.url, 'http://localhost'); p = decodeURIComponent(url.pathname); } catch { return send(res, 400, { error: 'bad url' }); }
  if (p.includes('\0')) return send(res, 400, { error: 'bad url' });

  // Anti « DNS rebinding » : un site web ne peut pas se faire passer pour localhost afin de lire ou piloter le pack
  if (HOST === '127.0.0.1' || HOST === 'localhost') {
    const h = String(req.headers.host || '').replace(/:\d+$/, '').toLowerCase();
    if (h !== 'localhost' && h !== '127.0.0.1' && h !== '[::1]') return send(res, 403, 'Interdit', 'text/plain');
  }

  // Flux temps réel (Server-Sent Events)
  if (p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`retry: 1000\nevent: state\ndata: ${JSON.stringify(state)}\n\n`);
    clients.add(res);
    if (url.searchParams.get('meters') === '1') meterClients.add(res);
    const from = url.searchParams.get('obs');
    if (from && from.startsWith('/') && from.length < 300) {
      const cid = crypto.randomBytes(8).toString('hex');
      obsSources.set(res, { cid, path: from, active: null, visible: null });
      res.write(`event: hello\ndata: ${JSON.stringify({ cid })}\n\n`);
      presenceChanged();
    }
    const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15000);
    const bye = () => { clearInterval(ka); clients.delete(res); meterClients.delete(res); if (obsSources.delete(res)) presenceChanged(); };
    req.on('close', bye); res.on('error', bye);
    return;
  }

  // Stream Deck (extension « Web Requests » / API Ninja, ou action Site web) : /api/deck/<action>[/<valeur>]?key=<clé>
  const dk = /^\/api\/deck\/([a-z-]+)(?:\/([^/]+))?\/?$/.exec(p);
  if (dk && dk[1] !== 'info' && dk[1] !== 'reset') {
    const key = url.searchParams.get('key') || '';
    if (!/^[a-f0-9]{24}$/.test(key) || !crypto.timingSafeEqual(Buffer.from(key), Buffer.from(auth.deckKey))) return send(res, 403, { error: 'clé Stream Deck invalide' });
    return send(res, doAction(dk[1], dk[2]) ? 200 : 404, { ok: true });
  }

  // Retour de l'autorisation Twitch : protégé par le code à usage unique créé depuis l'admin (pas par le mot de passe)
  if (p === '/api/twitch/token' && req.method === 'POST') {
    try { const b = await readBody(req); const ok = await twitch.setToken(b.token, b.state); return send(res, ok ? 200 : 403, ok ? twitch.status() : { error: 'lien expiré, relance la connexion depuis l’admin' }); }
    catch { return send(res, 400, { error: 'json invalide' }); }
  }

  // Relais des POV (application de bureau) : l'overlay /pov envoie son offre WebRTC et reçoit l'image + le son limité.
  // Sans mot de passe (les overlays ne sont pas connectés), mais seulement depuis ce PC et jamais depuis une page web d'un autre site.
  if (p === '/api/povlive' && req.method === 'POST') {
    const org = req.headers.origin;
    if (org && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(org)) return send(res, 403, { error: 'origine refusée' });
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    if (!povrec || !povrec.relayOffer) return send(res, 503, { error: 'relais disponible dans l’application de bureau' });
    if (state.pov.relay === false) return send(res, 503, { error: 'relais désactivé' });
    const id = String(b.id || ''), cid = String(b.cid || ''), sdp = String(b.sdp || '');
    if (!state.players.some(x => x.id === id) || !/^[a-z0-9]{6,40}$/i.test(cid) || !sdp.startsWith('v=0') || sdp.length > 30000) return send(res, 400, { error: 'demande invalide' });
    try { return send(res, 200, { sdp: await povrec.relayOffer(id, cid, sdp, { preview: !!b.preview }) }); }
    catch (e) { return send(res, e.code === 404 ? 404 : 409, { error: e.message }); }
  }
  if (p === '/api/povlive/close' && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    const cid = String(b.cid || '');
    if (povrec && povrec.relayClose && /^[a-z0-9]{6,40}$/i.test(cid)) povrec.relayClose(cid);
    return send(res, 200, { ok: true });
  }

  // --- Connexion à l'admin ---
  if (p === '/api/auth' && req.method === 'GET') return send(res, 200, { ok: loggedIn(req) });
  if (p === '/api/login' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    const left = blockedFor(ip);
    if (left) return send(res, 429, { error: `Trop d'essais. Réessaie dans ${left} s.`, wait: left });
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    const pass = typeof b.password === 'string' ? b.password.trim() : '';
    if (pass && pass.length <= 200 && await checkPassword(pass)) { fails.delete(ip); return send(res, 200, { token: newSession() }); }
    failed(ip); await wait(600); // ralentit les essais en rafale
    const w = blockedFor(ip);
    return send(res, w ? 429 : 401, { error: w ? `Trop d'essais. Réessaie dans ${w} s.` : 'Mot de passe incorrect.', wait: w });
  }

  // Tout le reste qui modifie quelque chose exige une session ouverte (les overlays, eux, ne font que lire)
  if (req.method !== 'GET' && req.method !== 'HEAD' && !loggedIn(req))
    return send(res, 401, { error: 'connexion requise' });

  if (p === '/api/logout' && req.method === 'POST') {
    delete auth.sessions[sha(req.headers['x-kx-token'])]; saveAuth();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/password' && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    const cur = typeof b.current === 'string' ? b.current.trim() : '';
    const next = typeof b.next === 'string' ? b.next.trim() : '';
    if (!(await checkPassword(cur))) { await wait(600); return send(res, 403, { error: 'Mot de passe actuel incorrect.' }); }
    if (next.length < 10 || next.length > 200) return send(res, 400, { error: 'Le nouveau mot de passe doit faire au moins 10 caractères.' });
    auth.hash = await hashPassword(next);
    auth.sessions = {}; // déconnecte tous les autres appareils
    return send(res, 200, { token: newSession() });
  }

  // Replay des POV : état (admin) et clips (overlay /pov)
  if (p === '/api/povrec' && req.method === 'GET') return send(res, 200, povStatus);
  { const m = /^\/povrec\/clip\/([a-z0-9]{6,24})\.mp4$/.exec(p); if (m && req.method === 'GET') return sendClip(req, res, m[1]); }
  // Valeurs d'origine de chaque module (boutons « Réinitialiser » de l'admin)
  if (p === '/api/defaults' && req.method === 'GET') return send(res, 200, { state: normalize({}), player: fill(PLAYER, {}) });
  if (p === '/api/state') {
    if (req.method === 'GET') return send(res, 200, state);
    if (req.method === 'POST') {
      try {
        const next = await readBody(req);
        if (!isObj(next) || !Array.isArray(next.players)) return send(res, 400, { error: 'state invalide' });
        // Envoyé depuis une version plus ancienne : un autre admin a modifié entre-temps
        if (next.rev !== undefined && next.rev !== state.rev) return send(res, 409, state);
        const rev = state.rev + 1;
        const live = state.poll;
        state = normalize(next); state.rev = rev;
        if (live.open && state.poll.open) state.poll.votes = live.votes;
        save(); broadcast('state', state); twitch.configure();
        return send(res, 200, { ok: true, rev, state });
      } catch { return send(res, 400, { error: 'json invalide' }); }
    }
  }

  // Clé Stream Deck : lecture et renouvellement (session obligatoire, même en lecture)
  if (p === '/api/deck/info') return loggedIn(req) ? send(res, 200, { key: auth.deckKey, actions: Object.keys(ACTIONS) }) : send(res, 401, { error: 'connexion requise' });
  if (p === '/api/deck/reset' && req.method === 'POST') { auth.deckKey = crypto.randomBytes(12).toString('hex'); saveAuth(); return send(res, 200, { key: auth.deckKey }); }
  // OBS (replay) : état, réglages (mot de passe rangé à part), préparation de la scène, replay
  if (p === '/api/obs') return loggedIn(req) ? send(res, 200, obs.status()) : send(res, 401, { error: 'connexion requise' });
  if (p.startsWith('/api/obs/') && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    try {
      if (p === '/api/obs/config') { obs.configure(b); return send(res, 200, obs.status()); }
      if (p === '/api/obs/setup') return send(res, 200, await obs.setup());
      if (p === '/api/obs/replay') return send(res, 200, await obs.play({ slow: !!b.slow }));
      if (p === '/api/obs/stop') { await obs.stop(); return send(res, 200, { ok: true }); }
    } catch (e) { return send(res, 409, { error: e.message }); }
    return send(res, 404, { error: 'inconnu' });
  }
  // Check-list avant le live : ce que l'admin ne peut pas savoir seul
  if (p === '/api/checklist') return loggedIn(req) ? send(res, 200, { passwordChanged: !!auth.hash, twitch: twitch.status(), obs: obs.status() }) : send(res, 401, { error: 'connexion requise' });

  if (p === '/api/action' && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'json invalide' }); }
    return send(res, doAction(String(b.name || ''), b.arg) ? 200 : 404, { ok: true });
  }

  // Envoi d'image depuis l'admin (photo recadrée, logo de sponsor ou d'équipe) : enregistrée dans le dossier perso
  if (p === '/api/upload' && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 413, { error: 'image trop lourde' }); }
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!m) return send(res, 400, { error: 'image invalide (PNG, JPEG ou WebP)' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3.5e6) return send(res, 413, { error: 'image trop lourde' });
    const sub = b.kind === 'logo' ? 'logos' : 'photos';
    const dir = path.join(USER_DIR || ROOT, sub);
    const name = (fileSlug(b.name) || 'image') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), buf); }
    catch (e) { return send(res, 500, { error: 'enregistrement impossible : ' + e.message }); }
    return send(res, 200, { path: `/${sub}/${name}?v=${Date.now()}` });
  }

  // Configurations enregistrées : list | save (état envoyé par l'admin) | load | delete
  if (p === '/api/presets' && req.method === 'POST') {
    let b; try { b = await readBody(req); } catch { return send(res, 413, { error: 'json invalide' }); }
    const all = readPresets(), name = String(b.name || '').trim().slice(0, 60);
    const list = () => Object.entries(all).map(([n, v]) => ({ name: n, at: v.at || 0 })).sort((a, z) => z.at - a.at);
    const write = () => fs.writeFileSync(PRESETS, JSON.stringify(all));
    if (b.action === 'save') {
      if (!name || !isObj(b.state)) return send(res, 400, { error: 'nom ou état manquant' });
      if (!all[name] && Object.keys(all).length >= 40) return send(res, 400, { error: '40 configurations maximum' });
      const { rev, ...data } = b.state; all[name] = { at: Date.now(), state: data };
      write(); return send(res, 200, { list: list() });
    }
    if (b.action === 'load') return all[name] ? send(res, 200, { state: normalize(all[name].state) }) : send(res, 404, { error: 'introuvable' });
    if (b.action === 'delete') { delete all[name]; write(); return send(res, 200, { list: list() }); }
    return send(res, 200, { list: list() });
  }

  if (p === '/api/trigger' && req.method === 'POST') {
    try { const t = await readBody(req); broadcast('trigger', { ...t, at: Date.now() }); return send(res, 200, { ok: true }); }
    catch { return send(res, 400, { error: 'json invalide' }); }
  }

  // Mises à jour de l'application de bureau (fournies par electron/main.js ; absentes avec « node server.js »)
  if (p === '/api/update' && req.method === 'GET') return send(res, 200, updater ? updater.status() : { supported: false });
  if (p === '/api/update/check' && req.method === 'POST') { if (updater) updater.check(true); return send(res, 200, updater ? updater.status() : { supported: false }); }
  if (p === '/api/update/install' && req.method === 'POST') {
    if (!updater || updater.status().state !== 'ready') return send(res, 409, { error: 'aucune mise à jour prête' });
    send(res, 200, { ok: true }); return updater.install();
  }

  // Présence des sources OBS (sans mot de passe : ne révèle que les adresses des overlays ouverts)
  if (p === '/api/presence' && req.method === 'GET') {
    const cid = url.searchParams.get('cid');
    if (cid) {
      const flag = k => { const v = url.searchParams.get(k); return v === '1' ? true : v === '0' ? false : null; };
      for (const src of obsSources.values()) if (src.cid === cid) { src.active = flag('active'); src.visible = flag('visible'); presenceChanged(); }
    }
    return send(res, 200, presence());
  }
  if (p === '/api/photos') return send(res, 200, listPhotos());
  if (p === '/api/twitch' && req.method === 'GET') return send(res, 200, { status: twitch.status(), recent: twitch.recent() });
  if (p === '/api/twitch/state' && req.method === 'POST') return send(res, 200, { state: twitch.newState() });
  if (p === '/api/twitch/logout' && req.method === 'POST') { await twitch.logout(); return send(res, 200, twitch.status()); }

  // Fichier vidéo du stinger (bouton « Télécharger » de l'admin) : la copie du dossier perso, sinon celle fournie avec l'application
  if (p === '/download/kaelyx-stinger.webm') {
    const dirs = [USER_DIR && path.join(USER_DIR, 'stinger'), process.resourcesPath && path.join(process.resourcesPath, 'stinger'), path.join(__dirname, 'stinger')].filter(Boolean);
    const file = dirs.map(d => path.join(d, 'kaelyx-stinger.webm')).find(f => fs.existsSync(f));
    if (!file) return send(res, 404, 'Fichier stinger introuvable', 'text/plain; charset=utf-8');
    res.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Disposition': 'attachment; filename="kaelyx-stinger.webm"', 'Cache-Control': 'no-store' });
    return fs.createReadStream(file).pipe(res);
  }

  // Fichiers statiques
  let rel = null;
  for (const [re, file] of ROUTES) if (re.test(p)) { rel = file; break; }
  if (!rel) rel = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
  const own = userFile(p);
  let file = own || path.normalize(path.join(ROOT, rel));
  if (!own && file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'Interdit', 'text/plain');
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (e, buf) => {
      if (e) return send(res, 404, 'Introuvable', 'text/plain; charset=utf-8');
      send(res, 200, buf, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    });
  });
}

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Le streampack tourne déjà (port ${PORT} occupé).`);
    console.error(`  Utilise la fenêtre déjà ouverte, ou ferme-la avant de relancer.`);
    console.error(`  Admin : http://localhost:${PORT}/admin\n`);
  } else console.error('\n  Démarrage impossible :', err.message, '\n');
  // Lancé par l'application de bureau : c'est elle qui prévient l'utilisateur
  if (require.main === module) process.exit(1);
  else module.exports.emit('error', err);
});
// Filet de sécurité : une erreur imprévue (Twitch, réseau…) est affichée, mais le serveur continue
process.on('uncaughtException', err => console.error('  Erreur inattendue :', err && err.stack || err));
process.on('unhandledRejection', err => console.error('  Erreur inattendue :', err && err.stack || err));

// Utilisé par l'application de bureau (electron/main.js) : événements 'ready' et 'error', close() avant de quitter
module.exports = new (require('events'))();
module.exports.port = PORT;
module.exports.broadcast = broadcast;
module.exports.setUpdater = u => { updater = u; };
module.exports.setPovRec = r => { povrec = r; povStatus.supported = !!r; povSend(); };
module.exports.povrecStatus = s => { Object.assign(povStatus, s, { supported: !!povrec }); povSend(); };
// Niveaux du son des POV après limiteur (dBFS, dix fois par seconde) : vu-mètres de l'admin
module.exports.povMeter = list => {
  if (!meterClients.size) return;
  const msg = `event: povmeter
data: ${JSON.stringify(list.map(m => ({ id: m.id, in: +m.in.toFixed(1), out: +m.out.toFixed(1), gr: +m.gr.toFixed(1) })))}

`;
  for (const c of meterClients) { try { c.write(msg); } catch { meterClients.delete(c); } }
};
module.exports.action = doAction;
module.exports.chatIn = m => pollVote(m); // tests : simule un message du chat
module.exports.getState = () => state;
module.exports.close = () => {
  clearTimeout(saveTimer);
  const { rev, ...data } = state;
  try { fs.writeFileSync(DATA, JSON.stringify(data, null, 2)); } catch {}
  for (const c of clients) try { c.end(); } catch {}
  server.close();
};

server.listen(PORT, HOST, () => {
  console.log('\n  KAELYX STREAMPACK');
  const q = '';
  console.log(`  Admin   : http://localhost:${PORT}/admin${q}`);
  console.log(`  Accueil : http://localhost:${PORT}/`);
  if (HOST === '0.0.0.0') {
    for (const ifs of Object.values(os.networkInterfaces())) for (const i of ifs || [])
      if (i.family === 'IPv4' && !i.internal) console.log(`  Réseau  : http://${i.address}:${PORT}/admin${q}`);
  }
  console.log('\n  Laisse cette fenêtre ouverte pendant le stream.\n');
  twitch.configure();
  module.exports.emit('ready', PORT);
});
