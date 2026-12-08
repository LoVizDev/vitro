/* Vitro — scène, mode édition, catalogue, apparence. */
const MOCK = !window.api;
if (MOCK) {
  // Aperçu hors Electron (navigateur) : faux fond d'écran et fausses données.
  const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
  const g = c.getContext('2d'); const lg = g.createLinearGradient(0, 0, 1600, 900);
  [[0, '#1b2a6b'], [.35, '#7b3fa0'], [.65, '#e8647a'], [1, '#f7b267']].forEach(([s, col]) => lg.addColorStop(s, col));
  g.fillStyle = lg; g.fillRect(0, 0, 1600, 900);
  for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${(i * 47) % 360},80%,65%,.5)`; g.beginPath(); g.arc((i * 263) % 1600, (i * 149) % 900, 30 + (i * 37) % 120, 0, 7); g.fill(); }
  const wall = c.toDataURL('image/jpeg', .9);
  document.body.style.background = `url(${wall}) center/cover`;
  window.api = {
    getState: async () => ({ config: JSON.parse(localStorage.vitro || '{}'), screen: { w: innerWidth, h: innerHeight, offX: 0, offY: 0 }, wallpaper: wall }),
    saveConfig: async (c2) => { localStorage.vitro = JSON.stringify(c2); },
    setIgnore() {}, editState() {}, shape() {}, liveBlur() {}, sys: async () => ({ cpu: 23, ramUsed: 9.4, ramTotal: 16 }), icon: async () => null,
    apps: async () => ['Chrome', 'Claude', 'Discord', 'Esabora', 'Spotify', 'Visual Studio Code', 'VLC', 'Paramètres', 'Calculatrice'].map((n) => ({ name: n, target: 'C:\\' + n + '.lnk' })), onUpdate() {}, onCursor() {},
    update: { check: async () => ({ available: false }), install: async () => ({ ok: true }) }, open: async (t) => console.log('open', t), pickFile: async () => null,
    media: { get: async () => ({ title: 'Nightcall', artist: 'Kavinsky', status: 'Playing' }), key: async () => {}, thumb: async () => null },
    ha: {
      getConf: async () => ({ url: 'http://homeassistant.local:8123', hasToken: true }), setConf: async () => {},
      list: async () => ({ ok: true, data: [{ id: 'light.salon', name: 'Salon', state: 'on', unit: '' }, { id: 'sensor.temp', name: 'Température séjour', state: '20.4', unit: '°C' }] }),
      states: async () => ({ ok: true, data: [{ id: 'light.salon', name: 'Lumière salon', state: 'on', unit: '', bri: 70 }, { id: 'sensor.t', name: 'Température séjour', state: '20.44', unit: '°C', dc: 'temperature' }, { id: 'switch.portail', name: 'Portail', state: 'off', unit: '' }, { id: 'climate.pac', name: 'PAC salon', state: 'heat', cur: 20.5, target: 21 }, { id: 'cover.volet', name: 'Volet chambre', state: 'open' }, { id: 'binary_sensor.porte', name: 'Porte garage', state: 'off', dc: 'garage_door' }] }),
      act: async () => ({ ok: true }), call: async () => ({ ok: true }),
    },
    onEdit(cb) { addEventListener('keydown', (e) => e.key === 'F2' && cb()); }, onWallpaper() {},
  };
}

const $ = (s, r = document) => r.querySelector(s);
const stage = $('#stage'), modal = $('#modal');
const THEME = { blur: 30, op: 16, radius: 26, tint: 'light', accent: '#7ab8ff', live: true };
const TINTS = { light: '255, 255, 255', dark: '12, 14, 28', night: '8, 9, 14' };
let S = { widgets: [], theme: { ...THEME } }, scr = { w: 1920, h: 1080, offX: 0, offY: 0 }, rawWall = null, editing = false;
const live = new Map(); // id -> { node, cleanup }

let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => api.saveConfig(S), 400); };
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- Fond flouté : le fond d'écran est flouté une fois, chaque widget en montre sa portion ---------- */
let wallURL = null;
async function buildWall() {
  const root = document.documentElement.style;
  if (!rawWall) { root.setProperty('--wall', 'none'); document.body.classList.add('nowall-all'); refreshAll(); return; }
  const img = new Image(); img.src = rawWall;
  try { await img.decode(); } catch { rawWall = null; return buildWall(); }
  const k = .5, cw = Math.round(scr.w * k), ch = Math.round(scr.h * k);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  const sc = Math.max(cw / img.width, ch / img.height), dw = img.width * sc, dh = img.height * sc;
  const draw = () => g.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh); // même cadrage que « Remplir »
  draw(); g.filter = `blur(${S.theme.blur * k}px) saturate(1.7) brightness(1.05)`; draw();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .9));
  if (wallURL) URL.revokeObjectURL(wallURL);
  wallURL = URL.createObjectURL(blob);
  root.setProperty('--wall', `url(${wallURL})`); document.body.classList.remove('nowall-all'); refreshAll();
}
function applyTheme() {
  const r = document.documentElement.style, t = S.theme;
  r.setProperty('--r', t.radius + 'px'); r.setProperty('--op', t.op / 100);
  r.setProperty('--tint', TINTS[t.tint] || TINTS.light); r.setProperty('--accent', t.accent);
  r.setProperty('--hl', t.tint === 'night' ? .2 : t.tint === 'dark' ? .4 : .55); document.body.classList.toggle('night', t.tint === 'night');
  r.setProperty('--sw', scr.w + 'px'); r.setProperty('--sh', scr.h + 'px');
}

/* ---------- Flou en direct : capture de l'écran (fonds animés type Lively, fenêtres derrière) ---------- */
let liveOn = false, liveStream = null;
const vid = document.createElement('video'); vid.muted = true;
const B = document.createElement('canvas'), bctx = B.getContext('2d');
const A = document.createElement('canvas'), actx = A.getContext('2d'); // fond « propre » mémorisé (sans curseur), avant floutage
const T = document.createElement('canvas'), tctx = T.getContext('2d'); // image capturée courante, trouée autour du curseur
const trail = []; let aReady = false; // positions récentes du curseur (écran)
api.onCursor((p) => { trail.push({ x: p.x, y: p.y, t: performance.now() }); if (trail.length > 60) trail.shift(); });
function cleanFrame(k, bw, bh) {
  // Le curseur est incrusté dans la capture. Plutôt que de le masquer avec un morceau d'image voisin (ça se voyait),
  // on garde en mémoire le fond tel qu'il était avant le passage du curseur : chaque nouvelle image met à jour tout
  // l'écran sauf un couloir aux bords fondus le long du trajet récent de la souris, où l'ancien fond est conservé.
  const now = performance.now();
  while (trail.length > 1 && now - trail[0].t > 350) trail.shift();
  tctx.globalCompositeOperation = 'source-over'; tctx.filter = 'none';
  tctx.clearRect(0, 0, bw, bh); tctx.drawImage(vid, 0, 0, bw, bh);
  if (aReady && trail.length) {
    tctx.save();
    tctx.globalCompositeOperation = 'destination-out'; tctx.filter = `blur(${Math.max(1, 12 * k)}px)`;
    tctx.lineCap = 'round'; tctx.lineJoin = 'round'; tctx.lineWidth = 96 * k; tctx.strokeStyle = '#000';
    tctx.beginPath();
    trail.forEach((p, n) => { const x = (p.x + 8) * k, y = (p.y + 12) * k; n ? tctx.lineTo(x, y) : tctx.moveTo(x, y); });
    const l = trail[trail.length - 1]; tctx.lineTo((l.x + 8) * k + 0.01, (l.y + 12) * k);
    tctx.stroke(); tctx.restore();
  }
  actx.drawImage(T, 0, 0); aReady = true;
}
function drawLive() {
  if (!liveOn || vid.readyState < 2) return;
  const bw = S.theme.blur < 8 ? 960 : 480, bh = Math.round(bw * scr.h / scr.w), k = bw / scr.w;
  if (B.width !== bw || B.height !== bh) { for (const c of [A, B, T]) { c.width = bw; c.height = bh; } aReady = false; }
  cleanFrame(k, bw, bh);
  bctx.filter = 'none'; bctx.drawImage(A, 0, 0);
  if (S.theme.blur > 0) { bctx.filter = `blur(${S.theme.blur * k}px) saturate(1.7) brightness(1.05)`; bctx.drawImage(A, 0, 0); }
  for (const w of S.widgets) {
    const L = live.get(w.id); if (!L) continue;
    const hh = w.h + (L.extra || 0), c = L.cv, cw = Math.max(1, Math.round(w.w / 2)), chh = Math.max(1, Math.round(hh / 2));
    if (c.width !== cw || c.height !== chh) { c.width = cw; c.height = chh; }
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(B, (w.x + scr.offX) * k, (w.y + scr.offY) * k, w.w * k, hh * k, 0, 0, cw, chh);
  }
  if (launcher) {
    const { x, y, w: lw, h: lh, cv } = launcher;
    if (cv.width !== lw / 2) { cv.width = lw / 2; cv.height = lh / 2; }
    cv.getContext('2d').drawImage(B, (x + scr.offX) * k, (y + scr.offY) * k, lw * k, lh * k, 0, 0, cv.width, cv.height);
  }
}
function liveLoop() { if (!liveOn) return; drawLive(); vid.requestVideoFrameCallback(liveLoop); }
async function startLive() {
  if (MOCK || liveOn) return;
  try {
    api.liveBlur(true); // exclut Vitro de la capture avant de la démarrer
    liveStream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'never', width: { max: 1280 }, height: { max: 800 }, frameRate: { max: 24 } }, audio: false });
    vid.srcObject = liveStream; await vid.play();
    liveOn = true; document.body.classList.add('live');
    liveStream.getVideoTracks()[0].onended = stopLive;
    console.log('flou en direct actif', vid.videoWidth, vid.videoHeight);
    liveLoop();
  } catch (e) { console.warn('flou en direct indisponible', e); stopLive(); }
}
function stopLive() {
  liveOn = false; if (liveStream) { liveStream.getTracks().forEach((t) => t.stop()); liveStream = null; }
  api.liveBlur(false); document.body.classList.remove('live');
}

/* ---------- Zone cliquable : on indique à la fenêtre où sont les widgets (avec une marge pour l'ombre) ---------- */
let shapeT;
function sendShape(delay = 0) {
  clearTimeout(shapeT);
  shapeT = setTimeout(() => {
    const rects = S.widgets.filter((w) => live.has(w.id)).map((w) => ({ x: w.x - 14, y: w.y - 10, width: w.w + 28, height: w.h + (live.get(w.id).extra || 0) + 36 }));
    const t = document.getElementById('toast');
    if (launcher) { const r = launcher.node.getBoundingClientRect(); rects.push({ x: r.left - 14, y: r.top - 14, width: r.width + 28, height: r.height + 40 }); }
    if (t && !t.hidden) { const r = t.getBoundingClientRect(); rects.push({ x: r.left - 20, y: r.top - 20, width: r.width + 40, height: r.height + 40 }); }
    api.shape(rects);
  }, delay);
}

/* ---------- Widgets ---------- */
function place(w) {
  const n = live.get(w.id).node;
  Object.assign(n.style, { left: w.x + 'px', top: w.y + 'px', width: w.w + 'px', height: w.h + (live.get(w.id).extra || 0) + 'px' });
  $('.bg', n).style.backgroundPosition = `${-(w.x + scr.offX)}px ${-(w.y + scr.offY)}px`;
  n.classList.toggle('nowall', !rawWall);
  drawLive(); sendShape(30);
}
function refreshAll() { S.widgets.forEach((w) => live.has(w.id) && place(w)); }
function renderBody(w) {
  const L = live.get(w.id), def = WIDGETS[w.type], body = $('.body', L.node);
  if (L.cleanup) { try { L.cleanup(); } catch { /* rien */ } }
  body.replaceChildren();
  const out = def.render(body, w, { save, rerender: () => renderBody(w), grow: (px) => { const L = live.get(w.id); if (!L) return; const shrink = px < (L.extra || 0); L.extra = px; place(w); if (shrink) sendShape(450); } });
  L.cleanup = typeof out === 'function' ? out : null;
}
function mount(w) {
  const def = WIDGETS[w.type]; if (!def) return;
  w.cfg = w.cfg || { ...(def.defaults || {}) };
  const edit = el('div', { class: 'edit' },
    el('div', { class: 'tools' },
      (def.fields || def.custom) ? el('button', { title: 'Réglages', onclick: () => openSettings(w) }, '⚙') : null,
      el('button', { title: 'Retirer', onclick: () => remove(w) }, '✕')),
    el('div', { class: 'rs' }));
  const cv = el('canvas');
  const node = el('div', { class: 'widget' }, el('div', { class: 'bg' }, cv), el('div', { class: 'tint' }), el('div', { class: 'body' }), edit);
  node.dataset.id = w.id;
  stage.append(node); live.set(w.id, { node, cv, cleanup: null });
  place(w); renderBody(w); dragify(w, edit);
}
function remove(w) {
  const L = live.get(w.id); if (L.cleanup) L.cleanup(); L.node.remove(); live.delete(w.id);
  S.widgets = S.widgets.filter((x) => x !== w); save(); sendShape(30);
}
function addWidget(type) {
  const def = WIDGETS[type], n = S.widgets.length;
  const w = { id: uid(), type, w: def.w, h: def.h, cfg: { ...(def.defaults || {}) },
    x: Math.round((innerWidth - def.w) / 2 + ((n % 5) - 2) * 28), y: Math.round((innerHeight - def.h) / 2 + ((n % 5) - 2) * 28) };
  S.widgets.push(w); mount(w); save();
}
function dragify(w, edit) {
  edit.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tools')) return;
    const resize = e.target.classList.contains('rs'), sx = e.clientX, sy = e.clientY, o = { ...w };
    edit.setPointerCapture(e.pointerId);
    const snap = (v) => Math.round(v / 8) * 8;
    const move = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (resize) { w.w = Math.max(140, snap(o.w + dx)); w.h = Math.max(56, snap(o.h + dy)); }
      else { w.x = Math.min(innerWidth - 40, Math.max(40 - w.w, snap(o.x + dx))); w.y = Math.min(innerHeight - 40, Math.max(0, snap(o.y + dy))); }
      place(w);
    };
    const up = () => { edit.removeEventListener('pointermove', move); edit.removeEventListener('pointerup', up); save(); };
    edit.addEventListener('pointermove', move); edit.addEventListener('pointerup', up);
  });
}

/* ---------- Lanceur d'applications (ouvert depuis le dock) ---------- */
let launcher = null, appsCache = null;
function closeLauncher() { if (!launcher) return; launcher.node.remove(); launcher = null; sendShape(30); }
async function openLauncher(w) {
  if (launcher) return closeLauncher();
  if (editing) return;
  appsCache = appsCache || await api.apps() || [];
  const lw = Math.min(600, innerWidth - 24), lh = Math.min(440, innerHeight - 24);
  const x = Math.max(12, Math.min(innerWidth - lw - 12, Math.round(w.x + w.w / 2 - lw / 2)));
  const y = w.y - lh - 14 >= 8 ? w.y - lh - 14 : Math.min(innerHeight - lh - 12, w.y + w.h + 14);
  const cv = el('canvas'), grid = el('div', { class: 'lgrid' });
  const q = el('input', { class: 'lsearch', placeholder: 'Rechercher une application…', oninput: () => draw(), onkeydown: (e) => {
    if (e.key === 'Enter') { const f = grid.querySelector('button'); if (f) f.click(); } if (e.key === 'Escape') closeLauncher(); } });
  const run = (t) => { api.open(t); closeLauncher(); };
  const draw = () => {
    const f = q.value.trim().toLowerCase();
    const pinned = (w.cfg.items || []).filter((a) => !f || a.name.toLowerCase().includes(f));
    const rest = appsCache.filter((a) => !f || a.name.toLowerCase().includes(f)).slice(0, 72);
    const cell = (a) => el('button', { title: a.name, onclick: () => run(a.target) }, realIcon(el('span', { class: 'li', innerHTML: svg(kindIcon(a.target)) }), a.target), el('span', {}, a.name));
    grid.replaceChildren(
      ...(pinned.length ? [el('div', { class: 'lhead' }, 'Épinglées'), ...pinned.map(cell)] : []),
      el('div', { class: 'lhead' }, f ? 'Résultats' : 'Toutes les applications'),
      ...(rest.length ? rest.map(cell) : [el('div', { class: 'empty', style: 'grid-column:1/-1' }, 'Aucune application trouvée.')]));
  };
  const node = el('div', { id: 'launcher', class: rawWall ? '' : 'nowall' }, el('div', { class: 'bg' }, cv), el('div', { class: 'tint' }),
    el('div', { class: 'lbody' }, el('div', { class: 'lbar' }, el('span', { class: 'si', innerHTML: svg('search') }), q), grid));
  Object.assign(node.style, { left: x + 'px', top: y + 'px', width: lw + 'px', height: lh + 'px' });
  node.querySelector('.bg').style.backgroundPosition = `${-(x + scr.offX)}px ${-(y + scr.offY)}px`;
  document.body.append(node); launcher = { node, cv, x, y, w: lw, h: lh };
  draw(); drawLive(); sendShape(0); setTimeout(() => q.focus(), 60);
}
addEventListener('pointerdown', (e) => { if (launcher && !e.target.closest('#launcher') && !e.target.closest('.dk')) closeLauncher(); }, true);
addEventListener('blur', () => closeLauncher());

/* ---------- Fenêtres modales ---------- */
function sheet(title, build) {
  $('h2', modal).textContent = title; const body = $('.sheet-body', modal); body.replaceChildren();
  modal.hidden = false; build(body);
}
const closeSheet = () => { modal.hidden = true; };
$('.close', modal).onclick = closeSheet;
modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeSheet(); });

function field(label, input) { return el('label', { class: 'field' }, el('span', {}, label), input); }
function openCatalog() {
  sheet('Catalogue de widgets', (b) => {
    b.append(el('p', { class: 'muted' }, 'Clique pour ajouter. Un même widget peut être posé plusieurs fois.'),
      el('div', { class: 'cat' }, Object.entries(WIDGETS).map(([type, d]) =>
        el('button', { class: 'card', onclick: () => { addWidget(type); closeSheet(); } },
          ico(d.icon, 'big'), el('span', {}, el('b', {}, d.name), el('small', {}, d.desc))))));
  });
}
function openSettings(w) {
  const def = WIDGETS[w.type];
  sheet(def.name + ' — réglages', (b) => {
    const changed = () => { save(); renderBody(w); };
    for (const f of def.fields || []) {
      const inp = f.type === 'bool'
        ? el('input', { type: 'checkbox', checked: !!w.cfg[f.k], onchange: (e) => { w.cfg[f.k] = e.target.checked; changed(); } })
        : el('input', { type: f.type, value: w.cfg[f.k] || '', onchange: (e) => { w.cfg[f.k] = e.target.value; changed(); } });
      b.append(field(f.label, inp));
    }
    if (def.custom) def.custom(b, w, { changed, close: closeSheet });
    b.append(el('div', { class: 'actions' }, el('button', { class: 'btn primary', onclick: closeSheet }, 'OK')));
  });
}
function openLook() {
  sheet('Apparence du verre', (b) => {
    let t; const t0 = S.theme;
    const rng = (label, k, min, max, rebuild) => field(label, el('input', { type: 'range', min, max, value: t0[k], oninput: (e) => {
      t0[k] = +e.target.value; applyTheme(); save(); drawLive(); if (rebuild) { clearTimeout(t); t = setTimeout(buildWall, 120); }
    } }));
    const sel = el('select', { onchange: (e) => { t0.tint = e.target.value; if (t0.tint === 'night' && t0.op < 40) t0.op = 46; applyTheme(); save(); if (t0.tint === 'night') openLook(); } },
      el('option', { value: 'light' }, 'Verre clair'), el('option', { value: 'dark' }, 'Verre fumé'), el('option', { value: 'night' }, 'Nuit (verre sombre profond)'));
    sel.value = t0.tint;
    const src = el('select', { onchange: (e) => { t0.live = e.target.value === '1'; save(); t0.live ? startLive() : stopLive(); } },
      el('option', { value: '1' }, 'En direct (fonds animés, fenêtres)'), el('option', { value: '0' }, 'Fond d’écran Windows fixe (plus léger)'));
    src.value = t0.live === false ? '0' : '1';
    b.append(field('Source du flou', src), rng('Flou', 'blur', 0, 70, true), rng('Opacité de la teinte', 'op', 4, 60), rng('Arrondi des angles', 'radius', 0, 44),
      field('Teinte', sel),
      field('Couleur d’accent', el('input', { type: 'color', value: t0.accent, oninput: (e) => { t0.accent = e.target.value; applyTheme(); save(); } })),
      el('div', { class: 'actions' },
        el('button', { class: 'btn', onclick: () => { S.theme = { ...THEME }; applyTheme(); buildWall(); startLive(); save(); openLook(); } }, 'Réinitialiser'),
        el('button', { class: 'btn primary', onclick: closeSheet }, 'OK')));
  });
}
async function openHA() {
  const c = await api.ha.getConf();
  sheet('Connexion Home Assistant', (b) => {
    const url = el('input', { type: 'text', value: c.url || '', placeholder: 'http://homeassistant.local:8123' });
    const tok = el('input', { type: 'password', placeholder: c.hasToken ? 'Jeton enregistré — laisser vide pour le garder' : 'Jeton d’accès longue durée' });
    const msg = el('p', { class: 'muted' }, 'Le jeton se crée dans Home Assistant : ton profil → Sécurité → Jetons d’accès longue durée. Il est stocké chiffré sur ce PC.');
    b.append(field('Adresse', url), field('Jeton', tok), msg, el('div', { class: 'actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        await api.ha.setConf({ url: url.value, token: tok.value });
        const r = await api.ha.list();
        msg.className = r.ok ? 'muted' : 'err';
        msg.textContent = r.ok ? `Connecté : ${r.data.length} entités trouvées. Ajoute le widget « Home Assistant » puis choisis-les via ⚙.` : r.error;
        if (r.ok) S.widgets.filter((w) => w.type === 'ha').forEach(renderBody);
      } }, 'Enregistrer et tester'),
      el('button', { class: 'btn', onclick: closeSheet }, 'Fermer')));
  });
}

/* ---------- Mode édition et clics traversants ---------- */
function setEdit(v) {
  editing = v; document.body.classList.toggle('edit', v); if (!v) closeSheet(); closeLauncher();
  api.editState(v); api.setIgnore(!v); hot = v; sendShape(30);
}
let hot = false;
addEventListener('mousemove', (e) => {
  if (editing) return;
  const over = !!(e.target.closest && e.target.closest('.widget, #toast, #launcher'));
  if (over !== hot) { hot = over; api.setIgnore(!over); }
});
// Sortie de la fenêtre : on attend un court instant, car basculer le mode « clic traversant » déclenche de faux mouseleave (survol qui clignote).
let leaveT;
addEventListener('mousemove', () => clearTimeout(leaveT), true);
document.addEventListener('mouseleave', () => { clearTimeout(leaveT); leaveT = setTimeout(() => { if (!editing && hot) { hot = false; api.setIgnore(true); } }, 250); });
$('#bar').addEventListener('click', (e) => {
  const a = e.target.dataset.act;
  if (a === 'catalog') openCatalog(); if (a === 'look') openLook(); if (a === 'ha') openHA(); if (a === 'done') setEdit(false);
});
$('#dim').addEventListener('dblclick', () => setEdit(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!modal.hidden) closeSheet(); else if (editing) setEdit(false); } });
api.onEdit(() => setEdit(!editing));
const toast = $('#toast');
api.onUpdate((u) => { $('b', toast).textContent = `Mise à jour ${u.latest} disponible`; $('p', toast).textContent = u.notes || 'Nouvelle version de Vitro.'; toast.hidden = false; sendShape(50); });
toast.addEventListener('click', async (e) => {
  const a = e.target.dataset.u; if (!a) return;
  if (a === 'later') { toast.hidden = true; sendShape(30); if (!editing) { hot = false; api.setIgnore(true); } return; }
  $('p', toast).textContent = 'Téléchargement…';
  const r = await api.update.install(); if (r && !r.ok) $('p', toast).textContent = r.error;
});
api.onWallpaper((d) => { rawWall = d; buildWall(); });

/* ---------- Démarrage ---------- */
(async () => {
  const st = await api.getState();
  scr = st.screen; rawWall = st.wallpaper; $('#ver').textContent = st.version ? 'v' + st.version : '';
  const first = !st.config || !Array.isArray(st.config.widgets);
  S.theme = { ...THEME, ...((st.config && st.config.theme) || {}) };
  S.widgets = first ? [
    { id: uid(), type: 'clock', x: innerWidth - 348, y: 48, w: 300, h: 150 },
    { id: uid(), type: 'weather', x: innerWidth - 348, y: 216, w: 300, h: 210 },
    { id: uid(), type: 'calendar', x: innerWidth - 348, y: 444, w: 300, h: 290 },
    { id: uid(), type: 'notes', x: 48, y: 48, w: 280, h: 220 },
  ] : st.config.widgets;
  S.widgets.forEach((w) => { if (w.type === 'media' && !(w.cfg && w.cfg.v2)) { w.w = 240; w.h = 240; w.cfg = { ...(w.cfg || {}), v2: 1 }; } });
  S.widgets.forEach((w) => { if (w.type === 'calendar' && !(w.cfg && w.cfg.v3)) { if (w.h >= 380) w.h = 290; w.cfg = { ...(w.cfg || {}), v3: 1 }; } }); // calendrier repliable
  applyTheme(); await buildWall();
  S.widgets.forEach(mount);
  if (S.theme.live !== false) startLive();
  if (!S.theme.dockAdded) {
    S.theme.dockAdded = 1;
    if (!S.widgets.some((w) => w.type === 'dock')) {
      const want = [/chrome/i, /opera/i, /spotify/i, /discord/i, /steam/i, /visual studio code/i, /claude/i], items = [];
      try { const apps = await api.apps() || []; for (const re of want) { const a = apps.find((x) => re.test(x.name)); if (a && items.length < 7) items.push({ name: a.name, target: a.target }); } } catch { /* pas de liste */ }
      const d = { id: uid(), type: 'dock', w: 620, h: 66, x: Math.round((innerWidth - 620) / 2), y: innerHeight - 66 - 16, cfg: { items, clock: true, battery: true } };
      S.widgets.push(d); mount(d);
    }
    save();
  }
  if (first) { save(); setEdit(true); }
})();
