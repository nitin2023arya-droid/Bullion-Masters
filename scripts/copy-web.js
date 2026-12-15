const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT  = path.join(ROOT, 'www');

const FILES = ['index.html'];
const DIRS  = ['css', 'js'];

// clean
if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// copy root files
FILES.forEach(f => {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, f));
});

// copy asset dirs
DIRS.forEach(d => {
  const src = path.join(ROOT, d);
  if (!fs.existsSync(src)) return;
  const dest = path.join(OUT, d);
  fs.mkdirSync(dest, { recursive: true });
  fs.readdirSync(src).forEach(f => {
    const s = path.join(src, f);
    const t = path.join(dest, f);
    if (fs.statSync(s).isDirectory()) return; // skip nested for now
    fs.copyFileSync(s, t);
  });
});

// copy PDF libs from node_modules
const libDir = path.join(OUT, 'js', 'lib');
fs.mkdirSync(libDir, { recursive: true });
const LIBS = [
  ['jspdf',               'dist/jspdf.umd.min.js',                'jspdf.umd.min.js'],
  ['jspdf-autotable',     'dist/jspdf.plugin.autotable.min.js',   'jspdf.plugin.autotable.min.js']
];
LIBS.forEach(([pkg, rel, out]) => {
  const s = path.join(ROOT, 'node_modules', pkg, rel);
  if (fs.existsSync(s)) fs.copyFileSync(s, path.join(libDir, out));
});

console.log('✅ Web assets copied to www/');
