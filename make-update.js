// Génère update.json (liste des fichiers + empreintes) à publier dans le dépôt GitHub avec les fichiers.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const v = require('./version.json');
const files = ['app.js', 'preload.js', 'tray.png', 'helper.ps1', 'version.json', ...fs.readdirSync('renderer').map((f) => 'renderer/' + f)];
const out = { version: v.version, notes: v.notes, files: files.map((p) => ({ path: p, sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, p))).digest('hex') })) };
fs.writeFileSync('update.json', JSON.stringify(out, null, 2) + '\n'); console.log('update.json', out.version, files.length, 'fichiers');
