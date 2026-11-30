const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = __dirname;
const sourceRoot = path.join(root, 'projects');
const walk = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : /\.mp4$/i.test(file) ? [file] : [];
});
const hash = file => new Promise((resolve, reject) => {
  const digest = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', data => digest.update(data)).on('error', reject).on('end', () => resolve(digest.digest('hex')));
});
(async () => {
  const files = walk(sourceRoot);
  const candidates = new Map();
  for (const file of files) {
    const relative = path.relative(sourceRoot, file).split(path.sep).join('/');
    // Keep separate categories intact even if the same work appears in both.
    const key = relative.split('/')[0] + ':' + fs.statSync(file).size;
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push(file);
  }
  const duplicates = [];
  for (const group of candidates.values()) {
    if (group.length < 2) continue;
    const hashes = new Map();
    for (const file of group) {
      const digest = await hash(file);
      if (!hashes.has(digest)) hashes.set(digest, []);
      hashes.get(digest).push(file);
    }
    for (const [sha256, matches] of hashes) {
      if (matches.length < 2) continue;
      matches.sort((a, b) => Number(/ - copy/i.test(a)) - Number(/ - copy/i.test(b)) || a.length - b.length || a.localeCompare(b));
      const relative = file => path.relative(sourceRoot, file).split(path.sep).join('/');
      for (const file of matches.slice(1)) duplicates.push({exclude:relative(file),keep:relative(matches[0]),sha256});
    }
  }
  const report = {algorithm:'sha256-original-mp4', originalCount:files.length, uniqueCount:files.length - duplicates.length, duplicates};
  fs.writeFileSync(path.join(root, 'project-duplicates.json'), JSON.stringify(report, null, 2) + '\n');
  let saved = 0;
  for (const duplicate of duplicates) for (const [folder, extension] of [['projects','.webm'],['playback','.mp4']]) {
    const file = path.join(root, folder, duplicate.exclude.replace(/\.mp4$/i, extension));
    if (fs.existsSync(file)) saved += fs.statSync(file).size;
  }
  console.log(JSON.stringify({original:files.length,duplicates:duplicates.length,unique:report.uniqueCount,uploadSavingsGB:Number((saved/1e9).toFixed(2)),duplicatesFound:duplicates.map(({exclude,keep})=>({exclude,keep}))},null,2));
})().catch(error => {console.error(error.message);process.exitCode=1;});
