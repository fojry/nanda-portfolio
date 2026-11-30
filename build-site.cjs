const fs = require('node:fs');
const path = require('node:path');
const isDuplicateProject = require('./project-dedup.cjs');
const externalLinks = require('./project-links.js');
const root = __dirname;
const output = path.join(root, 'dist');
const mediaBase = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(mediaBase)) throw new Error('Set R2_PUBLIC_URL to your public R2 bucket URL before building.');
const categories = {
  'event-documentation': 'dokumentasi event',
  'drone-shot': 'drone shot',
  'instagram-content': 'konten instagram',
  'short-film': 'film'
};
const walk = (directory, prefix = '') => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const relative = path.posix.join(prefix, entry.name);
  return entry.isDirectory() ? walk(path.join(directory, entry.name), relative)
    : /\.webm$/i.test(entry.name) || (/\.mp4$/i.test(entry.name) && !fs.existsSync(path.join(directory, entry.name.replace(/\.mp4$/i, '.webm')))) ? [relative] : [];
});
const scannedManifest = Object.fromEntries(Object.entries(categories).map(([category, folder]) => [category, {
  category, folder, files: walk(path.join(root, 'projects', folder)).filter(file => !isDuplicateProject(`${folder}/${file}`))
}]));
const catalogPath = path.join(root, 'projects-manifest.json');
const hasLocalVideos = Object.values(scannedManifest).some(category => category.files.length);
const manifest = hasLocalVideos ? scannedManifest : JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
for (const category of Object.values(manifest)) {
  for (const key of Object.keys(externalLinks)) {
    const prefix = category.folder.toLowerCase() + '/';
    if (!key.startsWith(prefix)) continue;
    const linkedFile = key.slice(prefix.length) + '.webm';
    if (!category.files.some(file => file.toLowerCase() === linkedFile)) category.files.push(linkedFile);
  }
}
// Commit the catalog, not the videos, so clean Vercel checkouts retain projects.
if (hasLocalVideos) fs.writeFileSync(catalogPath, JSON.stringify(manifest, null, 2) + '\n');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'projects-manifest.json'), JSON.stringify(manifest));
fs.writeFileSync(path.join(output, 'project-catalog.js'), `
let catalogPromise;
window.fetchProjectCategory = category => {
  catalogPromise ||= fetch('projects-manifest.json').then(r => { if (!r.ok) throw new Error('Project catalog unavailable'); return r.json(); });
  return catalogPromise.then(data => ({ ok: Boolean(data[category]), json: () => Promise.resolve(data[category]) }));
};
`);
const assets = ['index.html', 'style.css', 'script.js', 'lazyload.js', 'modal-video.js', 'event-projects.js',
  'drone-projects.js', 'instagram-projects.js', 'short-film-projects.js', 'hero-preview.js', 'motion.js', 'view-more.js', 'thumbnail-titles.js', 'project-links.js'];
for (const name of assets) {
  let content = fs.readFileSync(path.join(root, name), 'utf8');
  // Keep all project listing static: Vercel does not run the local folder API.
  if (name.endsWith('-projects.js')) {
    content = content.replace(/fetch\('\/api\/projects\/([^']+)'\)/g, "window.fetchProjectCategory('$1')");
    // Deployed cards use JPG posters, not video downloads for thumbnails.
    content = content.replace(/  if \('IntersectionObserver' in window\) \{[\s\S]*?    observer\.observe\(card\);\r?\n  \}/g, '');
    content = content.replace(/  const observer = new IntersectionObserver\([\s\S]*?  observer\.observe\(card\);/g, '');
  }
  if (name !== 'modal-video.js') {
    // R2 contains one compatible MP4 per project, not redundant WebM copies.
    if (name === 'hero-preview.js') content = content.replace(/src: 'projects\/([^']+)\.webm'/g, `src: '${mediaBase}/playback/$1.mp4'`);
    // Only actual media path literals, never local scripts or API routes.
    content = content.replace(/(["'`])projects\//g, `$1${mediaBase}/projects/`);
  }
  if (name === 'index.html') content = content.replace('<script src="script.js">', '<script src="project-catalog.js"></script>\n    <script src="script.js">');
  if (name === 'lazyload.js') content = `
const posterObserver = new IntersectionObserver(entries => entries.forEach(({target, isIntersecting}) => {
  if (!isIntersecting) return;
  posterObserver.unobserve(target);
  const video = target.querySelector('video');
  const source = video && video.querySelector('source');
  if (!source) return;
  const sourceUrl = source.dataset.src || source.getAttribute('src');
  if (!sourceUrl) return;
  const poster = new URL(sourceUrl, document.baseURI).pathname.replace(/\\.(webm|mp4)$/i, '.jpg');
  const image = new Image();
  image.onload = () => {
    target.style.backgroundImage = 'url(' + JSON.stringify(poster) + ')';
    target.style.backgroundSize = 'cover';
    target.style.backgroundPosition = 'center';
    target.dataset.thumbnailReady = 'true';
    video.style.display = 'none';
  };
  image.src = poster;
}), {rootMargin:'240px'});
const observePosters = () => document.querySelectorAll('.project-visual').forEach(visual => {
  if (!visual.querySelector('video') || visual.dataset.posterObserved) return;
  visual.dataset.posterObserved = 'true';
  posterObserver.observe(visual);
});
observePosters();
new MutationObserver(observePosters).observe(document.body, {childList:true,subtree:true});
`;
  fs.writeFileSync(path.join(output, name), content);
}
const copyPosters = directory => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { copyPosters(file); continue; }
    if (!/\.jpg$/i.test(entry.name)) continue;
    const destination = path.join(output, path.relative(root, file));
    fs.mkdirSync(path.dirname(destination), {recursive:true});
    fs.copyFileSync(file, destination);
  }
};
copyPosters(path.join(root, 'projects'));
const outputSize = directory => fs.readdirSync(directory, {withFileTypes:true}).reduce((sum, entry) => {
  const file = path.join(directory, entry.name);
  return sum + (entry.isDirectory() ? outputSize(file) : fs.statSync(file).size);
}, 0);
const size = outputSize(output);
console.log(`Static website ready: ${(size / 1024).toFixed(1)} KB; ${Object.values(manifest).reduce((n, c) => n + c.files.length, 3)} video entries. Videos stay on R2.`);
