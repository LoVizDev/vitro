const { app, BrowserWindow, ipcMain, screen, Tray, Menu, globalShortcut, shell, dialog, safeStorage, net, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');

const VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).version;
const FEED = 'https://raw.githubusercontent.com/LoVizDev/vitro/main/';
const cmpV = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };

let win, tray, helper, editing = false, updInfo = null, updManifest = null, updBase = null, refreshTray = () => {};
const mediaWaiters = [], thumbWaiters = [];
const cfgPath = () => path.join(app.getPath('userData'), 'config.json');
let cfg = { widgets: null, theme: null, mode: 'desktop', hit: 'shape', ha: { url: '', token: '' } };
let lastRects = null;

function loadCfg() {
  try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgPath(), 'utf8')) }; } catch { /* premier lancement */ }
}
function saveCfg() {
  try { fs.writeFileSync(cfgPath(), JSON.stringify(cfg, null, 2)); } catch (e) { console.error(e); }
}

/* ---------- Fond d'écran (lu pour simuler le flou derrière les widgets) ---------- */
const wallPath = () => path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
function readWallpaper() {
  try { return 'data:image/jpeg;base64,' + fs.readFileSync(wallPath()).toString('base64'); } catch { return null; }
}

/* ---------- Diagnostic : état du helper écrit dans diag.json (dossier de données de Vitro) ---------- */
const diag = { version: VERSION, started: new Date().toISOString() };
function note(k, v) { diag[k] = v; try { fs.writeFileSync(path.join(app.getPath('userData'), 'diag.json'), JSON.stringify(diag, null, 2)); } catch { /* rien */ } }

/* ---------- Helper PowerShell (ordre des fenêtres, touches média, lecture en cours) ---------- */
function startHelper() {
  if (process.platform !== 'win32') return;
  const local = path.join(__dirname, 'helper.ps1'); // à côté du code (dev ou mise à jour), sinon dans les ressources de l'installeur
  const file = (!__dirname.includes('app.asar') && fs.existsSync(local)) ? local : path.join(process.resourcesPath, 'helper.ps1');
  helper = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true });
  note('helper', 'lancé');
  let buf = '';
  helper.stdout.on('data', (d) => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line === 'READY') { note('helper', 'prêt'); toBottom(); }
      if (line.startsWith('THUMB')) {
        const w = thumbWaiters.shift(), b = line.slice(6).trim(), bad = !b || b.startsWith('ERR');
        note('jaquette', bad ? (b || 'vide') : 'ok, ' + Math.round(b.length * 0.75) + ' octets');
        if (w) w(bad ? null : `data:image/${b.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,` + b);
      }
      if (line.startsWith('MEDIA ')) {
        let o = {}; try { o = JSON.parse(line.slice(6)); } catch { /* vide */ }
        if (JSON.stringify(o) !== diag.mediaRaw) { diag.mediaRaw = JSON.stringify(o); note('media', o); }
        const w = mediaWaiters.shift(); if (w) w(o);
      }
    }
  });
  helper.stderr.on('data', (d) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'helper.log'), d.toString('utf8')); } catch { /* rien */ } });
  helper.on('exit', (code) => { note('helper', 'arrêté (code ' + code + ')'); helper = null; mediaWaiters.splice(0).forEach((w) => w({})); thumbWaiters.splice(0).forEach((w) => w(null)); });
  helper.on('error', (e) => { note('helper', 'erreur : ' + String(e.message || e)); helper = null; });
}
function helperSend(cmd) { if (helper && helper.stdin.writable) helper.stdin.write(cmd + '\n'); }
function toBottom() {
  if (!win || cfg.mode !== 'desktop' || editing) return;
  const h = win.getNativeWindowHandle();
  const id = h.length >= 8 ? h.readBigUInt64LE(0).toString() : String(h.readUInt32LE(0));
  helperSend('bottom ' + id);
}

/* ---------- Zone cliquable ----------
   Mode « shape » : la fenêtre est découpée autour des widgets, le reste de l'écran ne lui appartient pas,
   donc les clics passent naturellement. Plus besoin de basculer le mode « clic traversant » au survol
   (c'est ce basculement qui faisait clignoter les cartes sous Windows). Mode « toggle » : ancien comportement. */
function applyHit() {
  if (!win) return;
  try {
    if (cfg.hit === 'toggle') { win.setShape([]); win.setIgnoreMouseEvents(!editing, { forward: true }); return; }
    win.setIgnoreMouseEvents(false);
    const b = win.getBounds(), full = [{ x: 0, y: 0, width: b.width, height: b.height }];
    if (editing) return win.setShape(full);
    const rects = (lastRects || []).map((r) => {
      const x = Math.max(0, Math.round(r.x)), y = Math.max(0, Math.round(r.y));
      return { x, y, width: Math.max(1, Math.min(b.width, Math.round(r.x + r.width)) - x), height: Math.max(1, Math.min(b.height, Math.round(r.y + r.height)) - y) };
    }).filter((r) => r.x < b.width && r.y < b.height);
    win.setShape(rects.length ? rects : [{ x: 0, y: 0, width: 1, height: 1 }]);
  } catch (e) { console.error('zone cliquable', e); }
}

/* ---------- Fenêtre ---------- */
function applyMode() {
  if (!win) return;
  if (cfg.mode === 'top') win.setAlwaysOnTop(true, 'floating');
  else { win.setAlwaysOnTop(false); toBottom(); }
}
function createWindow() {
  const d = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    ...d.workArea, frame: false, transparent: true, resizable: false, movable: false,
    minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
    hasShadow: false, show: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false },
  });
  applyHit();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    win.showInactive(); applyMode();
    // La version mise à jour a démarré correctement : on valide le démarrage.
    setTimeout(() => { if (global.VITRO_BOOT_FLAG) { try { fs.rmSync(global.VITRO_BOOT_FLAG, { force: true }); } catch { /* rien */ } } }, 4000);
  });
  win.on('blur', toBottom);
  win.on('minimize', () => win.restore());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}
function toggleEdit() {
  if (!win) return;
  if (!win.isVisible()) win.show();
  win.focus();
  win.webContents.send('edit:toggle');
}
function buildTray() {
  tray = new Tray(path.join(__dirname, 'tray.png'));
  tray.setToolTip('Vitro ' + VERSION);
  refreshTray = () => tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Modifier les widgets\tCtrl+Alt+W', click: toggleEdit },
    { type: 'separator' },
    { label: 'Posés sur le bureau', type: 'radio', checked: cfg.mode === 'desktop', click: () => { cfg.mode = 'desktop'; saveCfg(); applyMode(); } },
    { label: 'Toujours au premier plan', type: 'radio', checked: cfg.mode === 'top', click: () => { cfg.mode = 'top'; saveCfg(); applyMode(); } },
    { type: 'separator' },
    { label: 'Afficher / masquer\tCtrl+Alt+H', click: toggleVisible },
    { label: 'Survol : mode compatible (si un widget disparaît)', type: 'checkbox', checked: cfg.hit === 'toggle', click: (m) => { cfg.hit = m.checked ? 'toggle' : 'shape'; saveCfg(); applyHit(); } },
    { label: 'Lancer au démarrage de Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin,
      click: (m) => { app.setLoginItemSettings({ openAtLogin: m.checked }); } },
    { label: updInfo && updInfo.available ? `Installer la mise à jour ${updInfo.latest}` : `Rechercher une mise à jour (v${VERSION})`,
      click: async () => { if (updInfo && updInfo.available) return installUpdate().catch((e) => dialog.showErrorBox('Vitro', String(e.message || e)));
        const r = await checkUpdate(true); if (!r.available) dialog.showMessageBox({ message: r.error ? 'Vérification impossible : ' + r.error : `Vitro est à jour (v${VERSION}).` }); } },
    { type: 'separator' },
    { label: 'Quitter Vitro', click: () => app.quit() },
  ]));
  refreshTray();
  tray.on('click', toggleEdit);
}
function toggleVisible() { if (!win) return; if (win.isVisible()) win.hide(); else { win.showInactive(); applyMode(); } }

/* ---------- Mises à jour intégrées (code téléchargé depuis le dépôt GitHub, sans réinstaller) ---------- */
async function checkUpdate(notify) {
  try {
    // raw.githubusercontent.com garde la branche en cache ~5 min : on demande d'abord à l'API l'identifiant du dernier
    // commit, puis on lit les fichiers à l'adresse de ce commit précis (jamais périmée, et toujours cohérente).
    updBase = FEED;
    try {
      const c = await net.fetch('https://api.github.com/repos/LoVizDev/vitro/commits/main', { headers: { Accept: 'application/vnd.github.sha', 'User-Agent': 'Vitro' }, cache: 'no-store' });
      const sha = c.ok ? (await c.text()).trim() : '';
      if (/^[0-9a-f]{40}$/.test(sha)) updBase = `https://raw.githubusercontent.com/LoVizDev/vitro/${sha}/`;
    } catch { /* API indisponible : on garde la branche */ }
    const r = await net.fetch(updBase + 'update.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 404 ? 'aucune mise à jour publiée' : 'erreur ' + r.status);
    const m = await r.json(); updManifest = m;
    updInfo = { current: VERSION, latest: m.version, notes: m.notes || '', available: cmpV(m.version, VERSION) > 0 };
  } catch (e) { updInfo = { current: VERSION, latest: VERSION, notes: '', available: false, error: String(e.message || e) }; }
  refreshTray();
  if (notify && updInfo.available && win) win.webContents.send('update:available', updInfo);
  return updInfo;
}
async function installUpdate() {
  const m = updManifest; if (!m || !Array.isArray(m.files)) throw new Error('Aucune mise à jour à installer');
  const ud = app.getPath('userData'), tmp = path.join(ud, 'app-update.tmp'), dst = path.join(ud, 'app-update');
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const f of m.files) {
    if (!/^[\w.\-\/]+$/.test(f.path) || f.path.includes('..') || f.path.startsWith('/')) throw new Error('Fichier refusé : ' + f.path);
    const r = await net.fetch((updBase || FEED) + f.path + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('Téléchargement impossible : ' + f.path);
    const buf = Buffer.from(await r.arrayBuffer());
    if (crypto.createHash('sha256').update(buf).digest('hex') !== f.sha256) throw new Error('Fichier pas encore à jour côté GitHub (' + f.path + '). Réessaie dans quelques minutes.');
    const out = path.join(tmp, f.path); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
  }
  fs.rmSync(dst, { recursive: true, force: true }); fs.renameSync(tmp, dst);
  fs.rmSync(path.join(ud, 'update-boot.flag'), { force: true });
  app.relaunch(); app.exit(0);
}

/* ---------- Système ---------- */
let lastCpu = null;
function sysInfo() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) { for (const k in c.times) total += c.times[k]; idle += c.times.idle; }
  const cpu = lastCpu ? Math.round((1 - (idle - lastCpu.idle) / ((total - lastCpu.total) || 1)) * 100) : 0;
  lastCpu = { idle, total };
  return { cpu: Math.max(0, Math.min(100, cpu)), ramUsed: (os.totalmem() - os.freemem()) / 2 ** 30, ramTotal: os.totalmem() / 2 ** 30, up: os.uptime() };
}

/* ---------- Home Assistant ---------- */
function haToken() {
  if (!cfg.ha.token) return '';
  try { return safeStorage.decryptString(Buffer.from(cfg.ha.token, 'base64')); } catch { return ''; }
}
async function haFetch(p, opts = {}) {
  const base = (cfg.ha.url || '').replace(/\/+$/, '');
  if (!base || !cfg.ha.token) throw new Error('Home Assistant non configuré');
  const r = await net.fetch(base + p, {
    ...opts, headers: { Authorization: 'Bearer ' + haToken(), 'Content-Type': 'application/json' },
  });
  if (!r.ok) throw new Error('Home Assistant : erreur ' + r.status);
  return r.json();
}
const slim = (s) => { const a = s.attributes || {}; return {
  id: s.entity_id, state: s.state, name: a.friendly_name || s.entity_id, unit: a.unit_of_measurement || '', dc: a.device_class || '',
  bri: a.brightness != null ? Math.round(a.brightness / 2.55) : null, cur: a.current_temperature ?? null, target: a.temperature ?? null }; };
const wrap = (fn) => async (_e, ...a) => { try { return { ok: true, data: await fn(...a) }; } catch (e) { return { ok: false, error: String(e.message || e) }; } };

/* ---------- IPC ---------- */
function registerIpc() {
  ipcMain.handle('state:get', () => {
    const d = screen.getPrimaryDisplay();
    return {
      config: { widgets: cfg.widgets, theme: cfg.theme }, version: VERSION,
      screen: { w: d.bounds.width, h: d.bounds.height, offX: d.workArea.x - d.bounds.x, offY: d.workArea.y - d.bounds.y },
      wallpaper: readWallpaper(),
    };
  });
  ipcMain.handle('config:save', (_e, c) => { cfg.widgets = c.widgets; cfg.theme = c.theme; saveCfg(); });
  ipcMain.on('mouse:ignore', (_e, v) => { if (win && cfg.hit === 'toggle') win.setIgnoreMouseEvents(!!v, { forward: true }); });
  ipcMain.on('shape', (_e, rects) => { lastRects = Array.isArray(rects) ? rects : null; applyHit(); });
  // Flou en direct : on suit le curseur pour l'effacer de l'image capturée (sinon une tache sombre le suit sous les cartes).
  let curT = null, lastCur = '';
  ipcMain.on('blur:live', (_e, v) => {
    if (win) win.setContentProtection(!!v);
    clearInterval(curT); curT = null;
    if (v) curT = setInterval(() => {
      if (!win || win.isDestroyed()) return;
      const p = screen.getCursorScreenPoint(), b = screen.getPrimaryDisplay().bounds, k = p.x + ',' + p.y;
      if (k !== lastCur) { lastCur = k; win.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y }); }
    }, 16);
  });
  ipcMain.on('edit:state', (_e, v) => { editing = !!v; applyHit(); if (!editing) applyMode(); });
  ipcMain.handle('open', (_e, target) => {
    if (typeof target !== 'string' || !target) return;
    if (/^https?:\/\//i.test(target)) return shell.openExternal(target);
    return shell.openPath(target);
  });
  ipcMain.handle('pick', async (_e, kind) => {
    const filters = kind === 'image' ? [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] }] : [];
    const props = kind === 'folder' ? ['openDirectory'] : ['openFile'];
    const r = await dialog.showOpenDialog(win, { properties: props, filters });
    return r.canceled ? null : r.filePaths[0];
  });
  ipcMain.handle('media:get', () => new Promise((res) => {
    if (!helper) return res({ error: 'lecteur Windows inaccessible (helper arrêté)' });
    mediaWaiters.push(res); helperSend('media');
    setTimeout(() => { const i = mediaWaiters.indexOf(res); if (i >= 0) { mediaWaiters.splice(i, 1); res({}); } }, 5000);
  }));
  ipcMain.handle('media:thumb', () => new Promise((res) => {
    if (!helper) return res(null);
    thumbWaiters.push(res); helperSend('thumb');
    setTimeout(() => { const i = thumbWaiters.indexOf(res); if (i >= 0) { thumbWaiters.splice(i, 1); res(null); } }, 6000);
  }));
  const KEYS = { play: 0xB3, next: 0xB0, prev: 0xB1, up: 0xAF, down: 0xAE, mute: 0xAD };
  ipcMain.handle('media:key', (_e, k) => { if (KEYS[k]) helperSend('key ' + KEYS[k]); });

  ipcMain.handle('sys:get', () => sysInfo());
  // Icône réelle d'une appli, d'un fichier ou d'un raccourci (pour le dock et le lanceur).
  const iconCache = new Map();
  ipcMain.handle('icon:get', async (_e, p) => {
    if (typeof p !== 'string' || !p || /^https?:/i.test(p)) return null;
    if (iconCache.has(p)) return iconCache.get(p);
    let src = p, url = null;
    try { if (/\.lnk$/i.test(p)) { const l = shell.readShortcutLink(p); if (l.target && fs.existsSync(l.target)) src = l.target; } } catch { /* raccourci illisible */ }
    try { const img = await app.getFileIcon(src, { size: 'large' }); url = img.isEmpty() ? null : img.toDataURL(); } catch { /* pas d'icône */ }
    iconCache.set(p, url); return url;
  });
  // Applications du menu Démarrer (raccourcis .lnk), pour le lanceur.
  ipcMain.handle('apps:list', () => {
    const roots = [path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
      path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')];
    const out = new Map(), skip = /uninstall|d[ée]sinstall|readme|lisez|help|aide|documentation|license|licence|website|site web|release notes/i;
    const walk = (dir, depth) => {
      let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (depth < 4) walk(full, depth + 1); }
        else if (/\.lnk$/i.test(e.name)) { const name = e.name.replace(/\.lnk$/i, ''); if (!skip.test(name) && !out.has(name.toLowerCase())) out.set(name.toLowerCase(), { name, target: full }); }
      }
    };
    roots.forEach((r) => walk(r, 0));
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  });
  ipcMain.handle('update:check', () => checkUpdate(false));
  ipcMain.handle('update:install', wrap(() => installUpdate()));
  ipcMain.handle('ha:call', wrap(async (domain, service, data) => {
    if (!/^[a-z_]+$/.test(domain) || !/^[a-z_]+$/.test(service)) throw new Error('Service invalide');
    return haFetch(`/api/services/${domain}/${service}`, { method: 'POST', body: JSON.stringify(data || {}) });
  }));
  ipcMain.handle('ha:getConf', () => ({ url: cfg.ha.url, hasToken: !!cfg.ha.token }));
  ipcMain.handle('ha:setConf', (_e, { url, token }) => {
    cfg.ha.url = (url || '').trim();
    if (token) cfg.ha.token = safeStorage.encryptString(token.trim()).toString('base64');
    saveCfg();
  });
  ipcMain.handle('ha:list', wrap(async () => (await haFetch('/api/states')).map(slim).sort((a, b) => a.name.localeCompare(b.name))));
  ipcMain.handle('ha:states', wrap(async (ids) => {
    const all = await Promise.all((ids || []).map((id) => haFetch('/api/states/' + encodeURIComponent(id)).then(slim).catch(() => ({ id, state: '?', name: id, unit: '' }))));
    return all;
  }));
  ipcMain.handle('ha:act', wrap(async (id) => {
    const dom = String(id).split('.')[0];
    const svc = { scene: 'scene/turn_on', script: 'script/turn_on', button: 'button/press', input_button: 'input_button/press', lock: null }[dom];
    if (svc === null) throw new Error('Non pilotable ici');
    return haFetch('/api/services/' + (svc || 'homeassistant/toggle'), { method: 'POST', body: JSON.stringify({ entity_id: id }) });
  }));
}

app.whenReady().then(() => {
  loadCfg();
  registerIpc();
  // Flou en direct : le rendu capture l'écran principal (la fenêtre Vitro est exclue de la capture).
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    try {
      const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
      const id = String(screen.getPrimaryDisplay().id);
      cb({ video: srcs.find((s) => s.display_id === id) || srcs[0] });
    } catch { cb({}); }
  });
  startHelper();
  createWindow();
  buildTray();
  setTimeout(() => checkUpdate(true), 8000);
  setInterval(() => checkUpdate(true), 6 * 3600 * 1000);
  globalShortcut.register('Control+Alt+W', toggleEdit);
  globalShortcut.register('Control+Alt+H', toggleVisible);
  let t;
  try {
    fs.watchFile(wallPath(), { interval: 3000 }, () => {
      clearTimeout(t); t = setTimeout(() => win && win.webContents.send('wallpaper', readWallpaper()), 800);
    });
  } catch { /* pas de fond lisible */ }
  screen.on('display-metrics-changed', () => { if (win) { win.setBounds(screen.getPrimaryDisplay().workArea); lastRects = null; applyHit(); win.webContents.reload(); } });
});
app.on('second-instance', toggleEdit);
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (helper) helper.kill(); });
