'use strict';
// Builds the files of the play page (the artifact "Play Politics of Survival") from the simulator files.
//   node buildpage.js <current deck tables.json> <old deck tables.json> <page folder>
// The current deck's tables are params_11111.json. The old deck (before Dec 5, 2026) needs its own:
//   node calib.js 20000 6 1,1,1,1,1 6 olddeck=1     (writes params_11111_olddeck1.json)
// Writes engine.js (the engine wrapped for a browser: defines POSEngine), play.js (unchanged: defines POSPlay)
// and params.js (both tables: defines POS_TABLES, with the keys current and old). index.html is kept by hand in the page folder.
const fs = require('fs'), path = require('path');
const [current, old, out] = process.argv.slice(2);
if (!out) { console.error('usage: node buildpage.js <current deck tables> <old deck tables> <page folder>'); process.exit(1); }
const eng = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
fs.writeFileSync(path.join(out, 'engine.js'), "window.POSEngine = (function () {\n'use strict';\nconst module = { exports: {} };\n" + eng + "\nreturn module.exports;\n})();\n");
fs.copyFileSync(path.join(__dirname, 'play.js'), path.join(out, 'play.js'));
const P = f => JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')));
fs.writeFileSync(path.join(out, 'params.js'), 'window.POS_TABLES = {\ncurrent: ' + P(current) + ',\nold: ' + P(old) + '\n};\n');
for (const f of ['engine.js', 'play.js', 'params.js']) console.log(f, fs.statSync(path.join(out, f)).size, 'bytes');
