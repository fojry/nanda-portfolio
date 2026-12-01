const fs = require('node:fs');
const path = require('node:path');
const links = require('./project-links.js');
const root = __dirname;
const output = path.join(root, 'dist');
const mediaRoot = path.join(root, 'webm-compressed');
const folders = { 'event-documentation': 'dokumentasi event', 'instagram-content': 'konten instagram', 'short-film': 'film', 'drone-shot': 'drone shot' };
function walk(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const relative = path.posix.join(prefix, e.name);
    return e.isDirectory() ? walk(path.join(dir, e.name), relative) : /\.webm$/i.test(e.name) ? [relative] : [];
  });
}
if (!fs.existsSync(mediaRoot)) throw new Error('Compressed WebM videos are missing.');
const compatibleRoot = path.join(root, 'mp4-compatible');
const missingCompatible = walk(mediaRoot).filter(file => !fs.existsSync(path.join(compatibleRoot, file.replace(/\.webm$/i, '.mp4'))));
if (missingCompatible.length) throw new Error(`Compatible playback videos are not ready: ${missingCompatible.length} missing.`);
const smallerRoot = path.join(root, 'mp4-low-bitrate');
const smallerReady = walk(mediaRoot).every(file => fs.existsSync(path.join(smallerRoot, file.replace(/\.webm$/i, '.mp4'))));
fs.mkdirSync(output, { recursive: true });
const manifest = Object.fromEntries(Object.entries(folders).map(([category, folder]) => [category, { category, folder, files: walk(path.join(mediaRoot, folder)) }]));
for (const entry of Object.values(manifest)) for (const key of Object.keys(links)) {
  const prefix = entry.folder.toLowerCase() + '/';
  if (key.startsWith(prefix)) {
    const name = key.slice(prefix.length) + '.webm';
    if (!entry.files.some(f => f.toLowerCase() === name)) entry.files.push(name);
  }
}
fs.writeFileSync(path.join(output, 'projects-manifest.json'), JSON.stringify(manifest));
fs.writeFileSync(path.join(output, 'project-catalog.js'), `let catalogPromise; window.fetchProjectCategory = category => { catalogPromise ||= fetch('projects-manifest.json').then(r => { if (!r.ok) throw new Error('Project catalog unavailable'); return r.json(); }); return catalogPromise.then(data => ({ ok: Boolean(data[category]), json: () => Promise.resolve(data[category]) })); };`);
const assets = ['index.html','style.css','script.js','lazyload.js','modal-video.js','event-projects.js','drone-projects.js','instagram-projects.js','short-film-projects.js','hero-preview.js','motion.js','view-more.js','thumbnail-titles.js','project-links.js'];
for (const name of assets) {
  let content = fs.readFileSync(path.join(root, name), 'utf8');
  if (name.endsWith('-projects.js')) {
    content = content.replace(/fetch\('\/api\/projects\/([^']+)'\)/g, "window.fetchProjectCategory('$1')");
  }
  if (name === 'index.html') {
    content = content.replace('<script src="script.js">', '<script src="project-catalog.js"></script>\n    <script src="script.js">');
    content = content.replace('Ruang%20Aman%20Bersama-complete.webm', 'Ruang%20Aman%20Bersama.webm');
  }
  if (name === 'hero-preview.js') content = content.replace('Nais%20Pictures%20Showreel%202025-compatible.webm', 'Nais%20Pictures%20Showreel%202025.webm');
  fs.writeFileSync(path.join(output, name), content);
}
function copyTree(dir, rel = '', filter = () => true, namespace = 'projects') {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name), r = path.join(rel, e.name);
    if (e.isDirectory()) copyTree(f, r, filter, namespace);
    else if (filter(f)) { const target = path.join(output, namespace, r); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(f, target); }
  }
}
copyTree(path.join(root, 'projects'), '', p => /\.jpg$/i.test(p));
copyTree(mediaRoot, '', p => /\.webm$/i.test(p));
copyTree(smallerReady ? smallerRoot : compatibleRoot, '', p => /\.mp4$/i.test(p), 'playback');
console.log('Static site prepared with compressed WebM videos.');
