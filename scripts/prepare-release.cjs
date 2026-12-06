const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const [directory, version] = process.argv.slice(2);
if (!directory || !/^[a-f0-9]{40}$/.test(version || '')) {
  throw Error('Version de publication invalide.');
}
// Serve and cache the PDF worker and its dependencies from the app's origin.
const dependencies = {
  'supabase.min.js': 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js',
  'qrcode.min.js': 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js',
  'pdf-lib.min.js': 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  'pdf.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'pdf.worker.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'jsQR.js': 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
};
for (const [file, url] of Object.entries(dependencies)) {
  execFileSync('curl', ['--retry', '3', '--max-time', '45', '-fsSL', url, '-o', path.join(directory, file)]);
}

const index = path.join(directory, 'index.html');
let html = fs.readFileSync(index, 'utf8');
if (!html.includes('<meta name="ew-build" content="development">')) {
  throw Error('Identifiant de version absent du site.');
}
html = html.replace('<meta name="ew-build" content="development">', `<meta name="ew-build" content="${version}">`);
fs.writeFileSync(index, versionAssets(html));
const demo = path.join(directory, 'profile-demo.html');
fs.writeFileSync(demo, versionAssets(fs.readFileSync(demo, 'utf8')));

function versionAssets(source) {
  // Pin scripts and styles so an older service worker cannot return a previous build.
  return source.replace(/((?:src|href)="\.\/[^"?]+\.(?:js|css))(?:\?[^"]*)?(")/g, `$1?v=${version}$2`);
}

for (const name of ['sw.js', 'offline.js']) {
  const file = path.join(directory, name);
  const content = fs.readFileSync(file, 'utf8');
  if (!content.includes('__EW_BUILD__')) throw Error('Version de cache absente : ' + name);
  fs.writeFileSync(file, content.replaceAll('__EW_BUILD__', version));
}
fs.writeFileSync(path.join(directory, 'version.json'), JSON.stringify({ version }) + '\n');
