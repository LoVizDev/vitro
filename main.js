// Amorce : lance la version mise à jour (téléchargée dans le dossier utilisateur) si elle existe, sinon la version installée.
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
const ud = app.getPath('userData'), dir = path.join(ud, 'app-update'), flag = path.join(ud, 'update-boot.flag');
const drop = () => { try { fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(flag, { force: true }); } catch { /* rien */ } };
let entry = path.join(__dirname, 'app.js');
try {
  if (fs.existsSync(path.join(dir, 'app.js'))) {
    const bundled = require('./version.json').version;
    const v = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')).version;
    if (cmp(v, bundled) <= 0 || fs.existsSync(flag)) drop(); // plus ancienne que l'installée, ou dernier démarrage raté
    else { fs.writeFileSync(flag, v); global.VITRO_BOOT_FLAG = flag; entry = path.join(dir, 'app.js'); }
  }
} catch { drop(); entry = path.join(__dirname, 'app.js'); }
try { require(entry); } catch (e) {
  if (entry.startsWith(dir)) { drop(); require('./app.js'); } else throw e;
}
