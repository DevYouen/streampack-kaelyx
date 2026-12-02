/* Admin Kaelyx — onglet POV : pilotage en direct, éditeur de mises en page (glisser-déposer) et sources des joueurs.
   Chargé après admin.js : utilise S, save, renderTab, field, toggle, head, esc, toast, setPreview… */
let povEdit = null;   // id de la mise en page ouverte dans l'éditeur
let povSel = null;    // id de l'élément sélectionné
let povDrag = null;   // glissement en cours (bloque les re-rendus pendant le geste)

const POV_KINDS = { pov: 'POV', plate: 'Plaque', cam: 'Cam', logo: 'Logo' };
const POV_NEW = { pov: [480, 270], plate: [480, 56], cam: [400, 225], logo: [96, 96] };
const povUid = p => p + Math.random().toString(36).slice(2, 8);
const povLayouts = () => S.pov.layouts;
const povLi = () => Math.max(0, povLayouts().findIndex(l => l.id === povEdit));
const povLayout = () => povLayouts()[povLi()];
const povLive = () => povLayouts().find(l => l.id === S.pov.live) || povLayouts()[0];
const povSlotCount = l => Math.max(1, ...(l?.items || []).filter(i => i.kind === 'pov').map(i => i.slot + 1));
const povPlayer = slot => S.players.find(p => p.id === S.pov.slots[slot]);
function povLabel(i) {
  if (i.kind === 'cam' || i.kind === 'logo') return POV_KINDS[i.kind];
  const p = povPlayer(i.slot);
  return `${POV_KINDS[i.kind]} ${i.slot + 1}${p ? ' · ' + p.pseudo : ''}`;
}
const pct = (v, t) => (v / t * 100) + '%';
const povBox = i => `left:${pct(i.x, 1920)};top:${pct(i.y, 1080)};width:${pct(i.w, 1920)};height:${pct(i.h, 1080)}`;

TABS.pov = function () {
  if (!povLayouts().some(l => l.id === povEdit)) povEdit = S.pov.live;
  const live = povLive(), L = povLayout(), li = povLi();
  const slots = povSlotCount(live);
  const opts = [['', '— aucun —'], ...S.players.map(p => [p.id, p.pseudo])];
  const isLive = L.id === S.pov.live;
  const sel = L.items.find(i => i.id === povSel);
  const sj = sel ? L.items.indexOf(sel) : -1;

  return head('Joueurs en jeu', 'POV', 'Une seule source OBS : <b>' + esc(origin) + '/pov</b> (1920 × 1080). Clique sur un joueur pour le mettre en grand ; les autres passent sur les petites POV.') + `
  <div class="card" data-reset="pov-live"><div class="card-head"><h3 class="grow">En direct</h3>${toggle('Afficher les POV', 'pov.visible')}</div>
    <div class="pov-chips" role="group" aria-label="Mise en page en direct">${povLayouts().map(l =>
      `<button type="button" class="btn ${l.id === S.pov.live ? '' : 'ghost'}" data-act="pov-live" data-id="${esc(l.id)}" ${l.id === S.pov.live ? 'aria-pressed="true"' : 'aria-pressed="false"'}>${esc(l.name)}</button>`).join('')}</div>
    <p class="pov-sub">Mettre en grand (POV 1) :</p>
    <div class="pov-chips">${S.players.length ? S.players.map(p =>
      `<button type="button" class="btn ${S.pov.slots[0] === p.id ? '' : 'deep'}" data-act="pov-main" data-id="${esc(p.id)}">${esc(p.pseudo)}${S.pov.slots.indexOf(p.id) > 0 && S.pov.slots.indexOf(p.id) < slots ? ` <small>· POV ${S.pov.slots.indexOf(p.id) + 1}</small>` : ''}</button>`).join('')
      : ''}</div>
    ${S.players.length ? '' : empty('pov', 'Aucun joueur à mettre en grand', 'Les POV affichent les joueurs créés dans l’onglet Joueurs.', '<button type="button" class="btn" data-act="go" data-tab="players">Ajouter un joueur</button>')}
    <div class="grid" style="margin-top:16px">
      ${Array.from({ length: slots }, (_, s) => field(s ? `POV ${s + 1} (petite)` : 'POV 1 (principale)', `pov.slots.${s}`, { options: opts, rerender: true })).join('')}
      ${field('Transition entre mises en page', 'pov.transition', { options: [['logo', 'Logo Kaelyx (broadcast)'], ['sweep', 'Bande oblique'], ['fade', 'Fondu'], ['none', 'Aucune']], rerender: true })}
      ${S.pov.transition === 'logo' || !S.pov.transition ? field('Durée de la transition logo', 'pov.stingLen', { options: [['normal', 'Normale (2,6 s)'], ['court', 'Courte (2 s)'], ['eclair', 'Éclair (1,6 s)']] }) : ''}
    </div>
    <div class="row" style="margin-top:14px"><button type="button" class="btn deep" data-act="pov-sting">Jouer l’animation logo</button>
      <a class="btn ghost" href="/download/kaelyx-stinger.webm" download="kaelyx-stinger.webm" title="Même animation logo, en vidéo avec transparence (1920 × 1080) : pour Transitions de scène › Stinger dans OBS ou Streamlabs, point de transition 1200 ms">Télécharger la transition (.webm)</a>
      <span class="pov-sub" style="margin:0">Par exemple avant un replay ou un moment fort. Le fichier arrive dans Téléchargements.</span></div></div>

  ${povSoundCard()}

  <div class="card" data-reset="pov-layouts"><div class="card-head"><h3 class="grow">Éditeur de mise en page</h3>
      ${isLive ? '<span class="pov-live">● En direct : les changements sont visibles tout de suite</span>' : `<button type="button" class="btn" data-act="pov-live" data-id="${esc(L.id)}">Mettre en direct</button>`}</div>
    <div class="row pov-tools">
      <label class="field" style="min-width:200px"><span>Mise en page</span><select data-pov-edit>${povLayouts().map(l => `<option value="${esc(l.id)}" ${l.id === L.id ? 'selected' : ''}>${esc(l.name)}${l.id === S.pov.live ? ' (direct)' : ''}</option>`).join('')}</select></label>
      ${field('Nom', `pov.layouts.${li}.name`)}
      ${toggle('Fond animé', `pov.layouts.${li}.bg`)}
      <button type="button" class="btn ghost" data-act="pov-new">Nouvelle</button>
      <button type="button" class="btn ghost" data-act="pov-dup">Dupliquer</button>
      <button type="button" class="btn ghost danger" data-act="pov-del" ${povLayouts().length < 2 ? 'disabled' : ''}>Supprimer</button>
    </div>
    <div class="row pov-tools"><span class="pov-sub">Ajouter :</span>
      ${Object.entries(POV_KINDS).map(([k, n]) => `<button type="button" class="btn deep" data-act="pov-add" data-kind="${k}">+ ${n}</button>`).join('')}
    </div>
    <div class="pov-canvas" id="povCanvas" aria-label="Mise en page ${esc(L.name)} (1920 × 1080)">
      ${L.items.map((i, j) => `<div class="pov-item k-${i.kind} ${i.id === povSel ? 'sel' : ''}" data-j="${j}" data-id="${esc(i.id)}" tabindex="0" style="${povBox(i)}" aria-label="${esc(povLabel(i))}">
        <span>${esc(povLabel(i))}</span>${['nw', 'ne', 'sw', 'se'].map(c => `<i class="h ${c}" data-h="${c}"></i>`).join('')}</div>`).join('')}
    </div>
    <p class="pov-sub">Glisse pour déplacer, tire un coin pour redimensionner. Aimantation aux bords, au centre et aux autres éléments (<kbd>Alt</kbd> : sans aimant). Les POV, cams et logos gardent leurs proportions (<kbd>Maj</kbd> : libre). Flèches : 1 px (<kbd>Maj</kbd> : 10 px), <kbd>Suppr</kbd> : retirer.</p>
    ${sel ? `<div class="pov-props"><div class="grid">
      ${field('Type', `pov.layouts.${li}.items.${sj}.kind`, { options: Object.entries(POV_KINDS), rerender: true })}
      ${sel.kind === 'pov' || sel.kind === 'plate' ? field('Emplacement', `pov.layouts.${li}.items.${sj}.slot`, { options: Array.from({ length: 8 }, (_, s) => [s, `POV ${s + 1}${s ? '' : ' (principale)'}`]), rerender: true, num: true }) : ''}
      ${field('X', `pov.layouts.${li}.items.${sj}.x`, { num: true })}${field('Y', `pov.layouts.${li}.items.${sj}.y`, { num: true })}
      ${field('Largeur', `pov.layouts.${li}.items.${sj}.w`, { num: true, min: 16 })}${field('Hauteur', `pov.layouts.${li}.items.${sj}.h`, { num: true, min: 16 })}
    </div><div class="row" style="margin-top:14px">
      <button type="button" class="btn ghost" data-act="pov-z" data-d="1">Premier plan</button>
      <button type="button" class="btn ghost" data-act="pov-z" data-d="-1">Arrière-plan</button>
      <button type="button" class="btn ghost" data-act="pov-fit" data-f="full">Plein écran</button>
      <button type="button" class="btn ghost" data-act="pov-fit" data-f="center">Centrer</button>
      <button type="button" class="btn ghost danger" data-act="pov-rm">Retirer</button>
    </div></div>` : '<p class="pov-sub">Clique sur un élément pour régler sa position au pixel près.</p>'}
  </div>

  <div class="card"><div class="card-head"><h3>Sources des POV</h3></div>
    <ul class="pov-help">
      <li><b>Live Twitch</b> : le joueur streame comme d’habitude, rien à faire de son côté. Tu écris juste sa chaîne. Quelques secondes de décalage.</li>
      <li><b>Envoi direct</b> : le joueur ne streame pas. Il ouvre son lien personnel et sa POV arrive ici en direct, sans décalage. Envoie-lui le message avec le bouton.</li>
      <li><b>Source OBS</b> : tu places toi-même une capture dans OBS sous <code>/pov</code> (position indiquée dans l’aperçu).</li>
    </ul>
    ${S.players.length ? S.players.map((p, i) => `<div class="pov-src">
      <div class="grid">
        <div class="field"><span>Joueur</span><b class="pov-name">${esc(p.pseudo)}</b></div>
        ${field('Source', `players.${i}.povSource`, { options: [['twitch', 'Live Twitch'], ['vdo', 'Envoi direct (lien joueur)'], ['obs', 'Source OBS']], rerender: true })}
        ${p.povSource === 'twitch' ? field('Chaîne Twitch', `players.${i}.povChannel`, { ph: p.twitch || 'nom de la chaîne' }) : ''}
      </div>
      ${p.povSource === 'vdo' ? `<div class="pov-link"><code>${esc(povPushUrl(p))}</code>
        <div class="row"><button type="button" class="btn" data-act="pov-msg" data-i="${i}">Copier le message pour ${esc(p.pseudo)}</button>
        <button type="button" class="btn ghost" data-act="pov-link" data-i="${i}">Copier le lien seul</button>
        <button type="button" class="btn ghost" data-act="pov-reset" data-i="${i}">Nouveau lien</button></div></div>` : ''}
    </div>`).join('') : '<p class="pov-sub">Aucun joueur pour l’instant.</p>'}
  </div>`;
};

/* ---------- Son des POV : gain et plafond en dB, vu-mètres en direct ----------
   Le son de chaque POV passe par le limiteur de l'application (relais vers /pov) : gain (dB) puis plafond (dBFS), niveau
   maximum jamais dépassé. Vu-mètres : niveau réellement envoyé à OBS / Streamlabs (après limiteur), dix fois par seconde. */
const POV_SVG = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const POV_ICON_SOUND = POV_SVG('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>');
const POV_ICON_MUTE = POV_SVG('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>');
const POV_DB = { gain: { min: -30, max: 12, def: 0 }, ceil: { min: -60, max: 0, def: -12 } };
const POV_FLOOR = -60; // bas des vu-mètres
// −12,5 dB : signe moins typographique et virgule ; « +3,0 dB » pour un gain positif
const dbTxt = (v, plus) => !Number.isFinite(v) || v <= -120 ? '−∞' : (v > 0 && plus ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
const dbPct = v => Math.max(0, Math.min(100, (v - POV_FLOOR) / -POV_FLOOR * 100));
const povPrs = () => (typeof prs !== 'undefined' ? prs : { supported: false, list: [] });
function povAudible(p) {
  const at = S.pov.slots.indexOf(p.id);
  if (at < 0 || at >= povSlotCount(povLive()) || S.pov.audio === 'none' || p.povMute) return false;
  return S.pov.audio === 'all' || at === 0;
}
// Le plafond est-il garanti pour ce joueur ? (relais de l'application en marche, son reçu)
function povGuard(p) {
  const r = povPrs();
  if (p.povSource === 'obs') return { k: '', t: 'Son géré dans OBS', h: 'Source OBS : le son ne passe pas par le streampack.' };
  if (!r.supported) return { k: 'warn', t: 'Non garanti', h: 'Le limiteur tourne dans l’application de bureau. Ici, le gain ne sert que de volume (baisse seulement) et le plafond n’est pas appliqué.' };
  if (S.pov.relay === false) return { k: 'warn', t: 'Non garanti', h: 'Relais désactivé : les POV utilisent le lecteur intégré, le plafond n’est pas appliqué.' };
  const x = r.list.find(y => y.id === p.id);
  if (!x) return { k: '', t: 'En veille', h: 'Le relais démarre tout seul dès qu’une source /pov (OBS, Streamlabs ou l’aperçu) affiche ce joueur, et s’arrête 90 s après : rien ne tourne pour rien.' };
  if (x.state === 'error') return { k: 'err', t: 'Erreur', h: x.error || 'Capture impossible. La POV s’affiche sans son (plafond respecté).' };
  if (x.state !== 'rec') return { k: '', t: 'Démarrage…', h: 'Le relais démarre. En attendant, la POV s’affiche sans son.' };
  if (!x.audio) return { k: 'warn', t: 'Pas de son reçu', h: 'Le relais tourne mais aucun son n’arrive du lecteur (chaîne hors ligne, joueur muet…).' };
  return { k: 'ok', t: 'Plafond garanti', h: 'Le son de cette POV passe par le limiteur : il ne dépasse jamais le plafond.' + (x.relay ? ` Envoyé à ${x.relay} source${x.relay > 1 ? 's' : ''} OBS / Streamlabs.` : ' Aucune source OBS / Streamlabs connectée pour l’instant.') };
}
function povDbInput(i, k, v, label) {
  const d = POV_DB[k], path = `players.${i}.pov${k === 'gain' ? 'Gain' : 'Ceil'}`;
  const pc = (v - d.min) / (d.max - d.min) * 100;
  return `<label class="pov-db k-${k}"><span>${label}</span>
    <input type="range" min="${d.min}" max="${d.max}" step="0.5" value="${v}" data-b="${path}" data-num data-db="${k}" style="--v:${pc}%" aria-label="${k === 'ceil' ? 'Plafond (niveau maximum)' : label}">
    <span class="pov-db-num"><input type="number" min="${d.min}" max="${d.max}" step="0.5" value="${v}" data-dbpath="${path}" data-db="${k}" aria-label="${label} (dB)"><i>${k === 'ceil' ? 'dBFS' : 'dB'}</i></span></label>`;
}
function povChRow(p, i) {
  const on = povAudible(p), g = povGuard(p);
  const gain = Number(p.povGain ?? 0), ceil = Number(p.povCeil ?? -12);
  const marks = [-48, -36, -24, -12, -6];
  const ticks = marks.map(t => `<b style="left:${dbPct(t)}%"></b>`).join('');
  const scale = [-60, ...marks, 0].map(t => `<span style="left:${dbPct(t)}%">${t ? dbTxt(t).replace(',0', '') : '0'}</span>`).join('');
  return `<div class="pov-ch ${p.povMute ? 'muted' : ''} ${on ? 'live' : ''}" data-pid="${esc(p.id)}">
    <div class="pov-ch-top">
      <b class="pov-vol-name">${esc(p.pseudo)}</b>
      <span class="pov-vol-state ${on ? 'on' : ''}">${on ? 'à l’antenne' : p.povMute ? 'coupé' : 'hors antenne'}</span>
      <span class="pov-guard ${g.k}" title="${esc(g.h)}">${esc(g.t)}</span>
      <button type="button" class="btn ghost sq" data-act="pov-mute" data-i="${i}" aria-pressed="${p.povMute ? 'true' : 'false'}" aria-label="${p.povMute ? 'Remettre le son de' : 'Couper le son de'} ${esc(p.pseudo)}">${p.povMute ? POV_ICON_MUTE : POV_ICON_SOUND}</button>
    </div>
    <div class="pov-meter" data-meter="${esc(p.id)}" style="--ceil:${dbPct(ceil)}%" role="meter" aria-label="Niveau de ${esc(p.pseudo)}" aria-valuemin="${POV_FLOOR}" aria-valuemax="0">
      <i class="lv"></i><i class="hold"></i><i class="cl" title="Plafond ${dbTxt(ceil)} dBFS"></i><span class="ticks">${ticks}</span>
    </div>
    <div class="pov-scale" aria-hidden="true">${scale}</div>
    <div class="pov-ch-read"><span><output data-mout>—</output> dBFS crête</span><span class="pov-gr" data-mgr>pas de son relayé</span></div>
    <div class="pov-ch-ctl">${povDbInput(i, 'ceil', ceil, 'Plafond')}${povDbInput(i, 'gain', gain, 'Gain')}</div>
  </div>`;
}
function povSoundCard() {
  const r = povPrs(), live = r.list.filter(x => x.state === 'rec').length;
  const pill = !r.supported ? '<span class="pill"><i></i>Application de bureau requise</span>'
    : S.pov.relay === false ? '<span class="pill err"><i></i>Plafond non garanti</span>'
    : `<span class="pill ${live ? 'ok' : ''}"><i></i>${live ? 'Limiteur actif · ' + live + ' POV' : 'En attente de POV'}</span>`;
  return `<div class="card" data-reset="pov-sound"><div class="card-head"><h3 class="grow">Son des POV</h3>${pill}</div>
    <p class="note" style="margin-bottom:14px"><b>Plafond</b> : niveau maximum de la POV, en dBFS (0 = le plus fort possible). Un limiteur dans l’application l’empêche
      de passer au-dessus, même sur un cri ou une explosion. <b>Gain</b> : monte ou baisse le son avant le limiteur. Le vu-mètre montre le niveau réellement envoyé
      à OBS / Streamlabs ; le trait blanc marque le plafond.</p>
    <div class="row" style="margin-bottom:14px">${toggle('Plafond garanti (son des POV relayé par l’application)', 'pov.relay', true)}</div>
    <div class="grid" style="margin-bottom:16px">
      ${field('Qui on entend', 'pov.audio', { options: [['main', 'POV principale seulement'], ['none', 'Tout coupé'], ['all', 'Toutes les POV']], rerender: true })}
      ${field('Qualité de l’image des POV', 'povrec.quality', { options: [['720', '720p · 30 i/s (léger)'], ['720-60', '720p · 60 i/s'], ['1080', '1080p · 30 i/s'], ['1080-60', '1080p · 60 i/s (lourd)']] })}
    </div>
    ${S.players.length ? `<div class="pov-mix">${S.players.map((p, i) => povChRow(p, i)).join('')}</div>` : '<p class="pov-sub">Aucun joueur pour l’instant.</p>'}
    <p class="note" style="margin-top:12px">${r.supported
      ? 'Avec « Toutes les POV », les sons s’additionnent : chaque POV respecte son plafond, mais le mélange peut être plus fort. L’aperçu de l’admin est toujours muet ; le son ne sort que dans OBS / Streamlabs. Laisse le volume de la source /pov à 0 dB dans le mélangeur.'
      : '<b>Lance l’application de bureau</b> pour que le plafond soit garanti. Sans elle, les POV utilisent le lecteur intégré : le gain ne fait que baisser le volume et le plafond n’est pas appliqué.'}</p>
  </div>`;
}

// Curseur (enregistré en direct par data-b) et case du même réglage restent synchronisés
function povDbShow(row, k, v) {
  const d = POV_DB[k];
  row.querySelectorAll(`[data-db="${k}"]`).forEach(x => {
    if (x !== document.activeElement || x.type === 'range') x.value = v;
    if (x.type === 'range') x.style.setProperty('--v', (v - d.min) / (d.max - d.min) * 100 + '%');
  });
  if (k === 'ceil') { const m = row.querySelector('.pov-meter'); m.style.setProperty('--ceil', dbPct(v) + '%'); m.querySelector('.cl').title = `Plafond ${dbTxt(v)} dBFS`; }
}
document.addEventListener('input', e => {
  const el = e.target.closest?.('input[type=range][data-db]'); if (!el) return;
  povDbShow(el.closest('.pov-ch'), el.dataset.db, Number(el.value));
});
// Case chiffrée : appliquée à la validation (Entrée ou sortie du champ), jamais pendant la frappe
// (une case vide ou « - » en cours de saisie ne doit pas relever le plafond, même une fraction de seconde)
document.addEventListener('change', e => {
  const el = e.target.closest?.('input[type=number][data-db]'); if (!el) return;
  const k = el.dataset.db, d = POV_DB[k], path = el.dataset.dbpath, row = el.closest('.pov-ch');
  let v = Number(String(el.value).replace(',', '.'));
  if (el.value === '' || !Number.isFinite(v)) v = Number(getP(path) ?? d.def);
  v = Math.min(d.max, Math.max(d.min, Math.round(v * 2) / 2));
  el.value = v;
  if (getP(path) !== v) { setP(path, v); save(true); }
  povDbShow(row, k, v);
});
// Vu-mètres : niveau envoyé (après limiteur), crête maintenue 1,5 s, réduction de gain du limiteur
const povMeterHold = new Map(); // id -> { v, at, seen }
KX.on('povmeter', list => {
  if (tab !== 'pov' || !Array.isArray(list)) return;
  const now = Date.now();
  for (const m of list) {
    const el = document.querySelector(`.pov-meter[data-meter="${CSS.escape(m.id)}"]`); if (!el) continue;
    let h = povMeterHold.get(m.id);
    if (!h || m.out >= h.v || now - h.at > 1500) { h = { v: m.out, at: now }; povMeterHold.set(m.id, h); }
    h.seen = now;
    el.style.setProperty('--lv', dbPct(m.out) + '%');
    el.style.setProperty('--hold', dbPct(h.v) + '%');
    const row = el.closest('.pov-ch'), limiting = m.gr < -0.3;
    row.classList.add('sig'); row.classList.toggle('limiting', limiting);
    row.querySelector('[data-mout]').textContent = dbTxt(h.v);
    row.querySelector('[data-mgr]').textContent = limiting ? `limiteur ${dbTxt(m.gr)} dB` : 'limiteur au repos';
  }
});
// Plus de niveaux reçus pour un joueur (relais arrêté) : vu-mètre éteint
setInterval(() => {
  if (tab !== 'pov') return;
  const now = Date.now();
  document.querySelectorAll('.pov-ch.sig').forEach(row => {
    const h = povMeterHold.get(row.dataset.pid);
    if (h && now - h.seen < 1500) return;
    row.classList.remove('sig', 'limiting');
    const el = row.querySelector('.pov-meter'); el.style.setProperty('--lv', '0%'); el.style.setProperty('--hold', '0%');
    row.querySelector('[data-mout]').textContent = '—'; row.querySelector('[data-mgr]').textContent = 'pas de son relayé';
  });
}, 700);

/* ---------- Envoi direct (VDO.Ninja) : lien et message pour le joueur ---------- */
const povPushUrl = (p, screen) => `https://vdo.ninja/?push=${encodeURIComponent(p.povVdo)}&${screen ? 'screenshare' : 'webcam'}&quality=0&label=${encodeURIComponent(p.pseudo)}`;
function povMessage(p) {
  return `Salut ${p.pseudo} ! Pour envoyer ta POV au cast Kaelyx :
1. Dans OBS ou Streamlabs, clique sur « Démarrer la caméra virtuelle ».
2. Ouvre ce lien dans Chrome : ${povPushUrl(p)}
3. Choisis la caméra virtuelle (OBS Virtual Camera), puis clique sur « Start ». Laisse l'onglet ouvert pendant tout le match.

Pas d'OBS ni de Streamlabs ? Ouvre plutôt ce lien et partage ton écran de jeu : ${povPushUrl(p, true)}
Ne partage ce lien avec personne d'autre.`;
}
async function povCopy(text, msg) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast(msg);
}

// Met à jour le canevas sans tout re-rendre (saisie au clavier, glissement)
function povSync() {
  const L = povLayout(), c = document.getElementById('povCanvas');
  if (!c || !L) return;
  c.querySelectorAll('.pov-item').forEach(el => {
    const i = L.items[+el.dataset.j]; if (!i) return;
    el.setAttribute('style', povBox(i));
    el.querySelector('span').textContent = povLabel(i);
  });
}
function povSyncProps() {
  const L = povLayout(), sel = L.items.find(i => i.id === povSel); if (!sel) return;
  const j = L.items.indexOf(sel), base = `pov.layouts.${povLi()}.items.${j}.`;
  for (const k of ['x', 'y', 'w', 'h']) { const el = document.querySelector(`[data-b="${base + k}"]`); if (el && el !== document.activeElement) el.value = sel[k]; }
}

/* ---------- Glisser-déposer ---------- */
const SNAP = 14; // px du 1920 × 1080
function povSnapTargets(L, skip) {
  const xs = [0, 960, 1920], ys = [0, 540, 1080];
  for (const i of L.items) if (i !== skip) { xs.push(i.x, i.x + i.w / 2, i.x + i.w); ys.push(i.y, i.y + i.h / 2, i.y + i.h); }
  return { xs, ys };
}
// Décalage à appliquer pour aimanter l'un des bords proposés (edges) sur une cible
function povSnap(edges, targets) {
  let best = null;
  for (const e of edges) for (const t of targets) { const d = t - e; if (Math.abs(d) <= SNAP && (best === null || Math.abs(d) < Math.abs(best))) best = d; }
  return best || 0;
}

document.addEventListener('pointerdown', e => {
  const el = e.target.closest('.pov-item'); if (!el || e.button !== 0) return;
  const L = povLayout(), i = L.items[+el.dataset.j]; if (!i) return;
  e.preventDefault();
  const canvas = document.getElementById('povCanvas');
  const mode = e.target.dataset.h || 'move';
  // Déplacer une POV emmène les plaques de son emplacement qui la touchent (et inversement pour l'aimantation)
  const touch = (a, b) => a.x <= b.x + b.w + 4 && b.x <= a.x + a.w + 4 && a.y <= b.y + b.h + 4 && b.y <= a.y + a.h + 4;
  const followers = mode === 'move' && i.kind === 'pov' && !(i.w >= 1920 && i.h >= 1080)
    ? L.items.filter(o => o !== i && o.kind === 'plate' && o.slot === i.slot && touch(o, i)).map(o => ({ o, x: o.x, y: o.y })) : [];
  const skip = new Set([i, ...followers.map(f => f.o)]);
  povDrag = { el, i, mode, sx: e.clientX, sy: e.clientY, k: canvas.clientWidth / 1920, start: { ...i }, moved: false, followers,
    targets: povSnapTargets({ items: L.items.filter(o => !skip.has(o)) }, null) };
  try { el.setPointerCapture(e.pointerId); } catch {}
  if (povSel !== i.id) { povSel = i.id; document.querySelectorAll('.pov-item.sel').forEach(n => n.classList.remove('sel')); el.classList.add('sel'); }
  el.focus({ preventScroll: true });
});
document.addEventListener('pointermove', e => {
  const d = povDrag; if (!d) return;
  const dx = (e.clientX - d.sx) / d.k, dy = (e.clientY - d.sy) / d.k;
  if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
  d.moved = true;
  const s = d.start, i = d.i, free = e.altKey, { xs, ys } = d.targets;
  if (d.mode === 'move') {
    let x = s.x + dx, y = s.y + dy;
    if (!free) { x += povSnap([x, x + s.w / 2, x + s.w], xs); y += povSnap([y, y + s.h / 2, y + s.h], ys); }
    i.x = Math.round(x); i.y = Math.round(y);
    for (const f of d.followers) { f.o.x = f.x + i.x - s.x; f.o.y = f.y + i.y - s.y; }
  } else {
    const west = d.mode.includes('w'), north = d.mode.includes('n');
    let x1 = s.x, y1 = s.y, x2 = s.x + s.w, y2 = s.y + s.h;
    if (west) x1 += dx; else x2 += dx;
    if (north) y1 += dy; else y2 += dy;
    if (!free) {
      if (west) x1 += povSnap([x1], xs); else x2 += povSnap([x2], xs);
      if (north) y1 += povSnap([y1], ys); else y2 += povSnap([y2], ys);
    }
    let w = Math.max(16, x2 - x1), h = Math.max(16, y2 - y1);
    if (i.kind !== 'plate' && !e.shiftKey) { const r = s.w / s.h; if (Math.abs(dx) >= Math.abs(dy)) h = w / r; else w = h * r; }
    i.w = Math.round(w); i.h = Math.round(h);
    i.x = Math.round(west ? s.x + s.w - w : s.x); i.y = Math.round(north ? s.y + s.h - h : s.y);
  }
  povSync(); povSyncProps();
  save(250); // l'aperçu suit pendant le geste
});
document.addEventListener('pointerup', () => {
  const d = povDrag; if (!d) return;
  povDrag = null;
  if (d.moved) save(true);
  renderTab(); // met à jour le panneau de réglages
  document.querySelector(`.pov-item[data-id="${CSS.escape(d.i.id)}"]`)?.focus({ preventScroll: true });
});

document.addEventListener('keydown', e => {
  const el = e.target.closest?.('.pov-item'); if (!el) return;
  const L = povLayout(), i = L.items[+el.dataset.j]; if (!i) return;
  const step = e.shiftKey ? 10 : 1;
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv) { e.preventDefault(); i.x += mv[0]; i.y += mv[1]; povSel = i.id; povSync(); povSyncProps(); save(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ACTIONS['pov-rm'](); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); povSel = i.id; renderTab(); document.querySelector(`.pov-item[data-id="${CSS.escape(i.id)}"]`)?.focus(); }
});

// Saisie dans les champs X/Y/Largeur/Hauteur/Nom : le canevas suit sans re-rendu (le champ garde le focus)
document.addEventListener('input', e => { if (e.target.dataset?.b?.startsWith('pov.layouts.')) povSync(); });
document.addEventListener('change', e => {
  if (!e.target.matches('[data-pov-edit]')) return;
  povEdit = e.target.value; povSel = null; renderTab();
  setPreview(povEdit === S.pov.live ? '/pov' : '/pov?layout=' + encodeURIComponent(povEdit));
});

/* ---------- Actions ---------- */
Object.assign(ACTIONS, {
  'pov-mute': d => { const p = S.players[+d.i]; if (!p) return; p.povMute = !p.povMute; save(true); renderTab(); },
  'pov-sting': () => { trigger({ kind: 'pov-sting' }); setPreview('/pov'); },
  'pov-msg': d => { const p = S.players[+d.i]; if (p) povCopy(povMessage(p), `Message copié : colle-le à ${p.pseudo} (Discord…)`); },
  'pov-link': d => { const p = S.players[+d.i]; if (p) povCopy(povPushUrl(p), 'Lien copié'); },
  'pov-reset': d => {
    const p = S.players[+d.i]; if (!p) return;
    if (!confirm(`Créer un nouveau lien pour ${p.pseudo} ? L'ancien ne marchera plus : il faudra lui renvoyer le message.`)) return;
    p.povVdo = ''; save(true); // le serveur génère un nouvel identifiant
    setTimeout(renderTab, 600);
  },
  'pov-live': d => { S.pov.live = d.id; povEdit = d.id; save(true); renderTab(); setPreview('/pov'); toast('Mise en page en direct : ' + (povLive()?.name || '')); },
  'pov-main': d => {
    const s = S.pov.slots, at = s.indexOf(d.id);
    if (at === 0) return;
    if (at > 0) [s[0], s[at]] = [s[at], s[0]];       // échange avec la POV principale
    else { s.unshift(d.id); s.length = Math.min(s.length, 8); } // l'ancienne principale passe en POV 2
    save(true); renderTab();
  },
  'pov-new': () => {
    const id = povUid('l');
    povLayouts().push({ id, name: 'Nouvelle mise en page', items: [{ id: povUid('i'), kind: 'pov', slot: 0, x: 0, y: 0, w: 1920, h: 1080 }] });
    povEdit = id; povSel = null; save(true); renderTab(); setPreview('/pov?layout=' + id);
  },
  'pov-dup': () => {
    const L = povLayout(), id = povUid('l');
    povLayouts().push({ id, name: L.name + ' (copie)', items: L.items.map(i => ({ ...i, id: povUid('i') })) });
    povEdit = id; povSel = null; save(true); renderTab(); setPreview('/pov?layout=' + id);
  },
  'pov-del': () => {
    const L = povLayout(); if (povLayouts().length < 2) return;
    const prev = clone(S.pov);
    S.pov.layouts = povLayouts().filter(l => l !== L);
    if (S.pov.live === L.id) S.pov.live = S.pov.layouts[0].id;
    povEdit = S.pov.live; povSel = null; save(true); renderTab(); setPreview('/pov');
    toast(`« ${L.name} » supprimée`, () => { S.pov = prev; });
  },
  'pov-add': d => {
    const L = povLayout(), [w, h] = POV_NEW[d.kind];
    const slot = d.kind === 'pov' ? povSlotCount(L) - (L.items.some(i => i.kind === 'pov') ? 0 : 1) : 0;
    const i = { id: povUid('i'), kind: d.kind, slot: Math.min(slot, 7), x: Math.round((1920 - w) / 2), y: Math.round((1080 - h) / 2), w, h };
    L.items.push(i); povSel = i.id; save(true); renderTab();
  },
  'pov-rm': () => {
    const L = povLayout(), at = L.items.findIndex(i => i.id === povSel); if (at < 0) return;
    const [gone] = L.items.splice(at, 1); povSel = null; save(true); renderTab();
    toast(`${POV_KINDS[gone.kind]} retiré`, () => { L.items.splice(at, 0, gone); });
  },
  'pov-z': d => {
    const L = povLayout(), at = L.items.findIndex(i => i.id === povSel); if (at < 0) return;
    const [i] = L.items.splice(at, 1);
    if (+d.d > 0) L.items.push(i); else L.items.unshift(i);
    save(true); renderTab();
  },
  'pov-fit': d => {
    const i = povLayout().items.find(x => x.id === povSel); if (!i) return;
    if (d.f === 'full') Object.assign(i, { x: 0, y: 0, w: 1920, h: 1080 });
    else Object.assign(i, { x: Math.round((1920 - i.w) / 2), y: Math.round((1080 - i.h) / 2) });
    save(true); renderTab();
  }
});
