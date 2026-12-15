/* Copies the web app (index.html, css/, js/ ...) into www/, the folder Capacitor packages into the APK. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');

/* required */
const required = ['index.html', 'css', 'js'];
/* copied only if they exist (icons, manifest, images, fonts ...) */
const optional = ['assets', 'icons', 'img', 'images', 'fonts', 'manifest.json', 'favicon.ico', 'favicon.png'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

required.forEach(function (name) {
  const src = path.join(root, name);
  if (!fs.existsSync(src)) {
    console.error('ERROR: "' + name + '" not found in the repository root. ' +
      'index.html, css/ and js/ must sit next to package.json.');
    process.exit(1);
  }
  fs.cpSync(src, path.join(out, name), { recursive: true });
});

optional.forEach(function (name) {
  const src = path.join(root, name);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(out, name), { recursive: true });
});

console.log('Web app copied to www/');
