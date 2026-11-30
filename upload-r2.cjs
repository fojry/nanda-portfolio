const fs = require('node:fs');
const path = require('node:path');
const isDuplicateProject = require('./project-dedup.cjs');
const externalLinks = require('./project-links.js');

async function main() {
  const root = __dirname;
  const useUnoptimized = process.argv.includes('--unoptimized');
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
  // One compatible version per video. JPG thumbnails ship with the website.
  const files = walk(path.join(root, 'playback')).filter(file => /\.mp4$/i.test(file)).filter(file => {
    const relative = path.relative(path.join(root, 'playback'), file).split(path.sep).join('/');
    return !isDuplicateProject(relative) && !externalLinks[relative.replace(/\.[^.]+$/, '').toLowerCase()];
  }).map(file => {
    const relative = path.relative(path.join(root, 'playback'), file);
    const optimized = path.join(root, 'optimized', relative);
    return {file:!useUnoptimized && fs.existsSync(optimized) ? optimized : file, key:'playback/'+relative.split(path.sep).join('/')};
  });
  const total = files.reduce((sum, item) => sum + fs.statSync(item.file).size, 0);
  console.log(`Upload plan: ${files.length} videos (${(total / 1e9).toFixed(2)} GB), one version per project. Thumbnails stay in the website.`);
  if (process.argv.includes('--dry-run')) return;
  const statusPath = path.join(root, 'video-optimization-status.json');
  if (!useUnoptimized && fs.existsSync(statusPath)) {
    const status = JSON.parse(fs.readFileSync(statusPath, 'utf8'));
    if (status.running || status.done !== status.total) throw new Error('Video optimization is not complete. Wait before uploading.');
  }
  const required = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'];
  for (const name of required) if (!process.env[name]) throw new Error(`Missing ${name}. Configure it locally, never in browser code.`);
  const { S3Client, HeadObjectCommand } = require('@aws-sdk/client-s3');
  const { Upload } = require('@aws-sdk/lib-storage');
  const client = new S3Client({
    region: 'auto', endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY }
  });
  let done = 0;
  for (const {file, key} of files) {
    const size = fs.statSync(file).size;
    try {
      const existing = await client.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }));
      if (existing.ContentLength === size) { console.log(`${++done}/${files.length} Already uploaded: ${key}`); continue; }
      throw new Error(`Object exists with different size: ${key}. No overwrite performed.`);
    } catch (error) {
      if (error.$metadata?.httpStatusCode !== 404 && error.name !== 'NotFound') throw error;
    }
    const upload = new Upload({ client, params: {
      Bucket: process.env.R2_BUCKET, Key: key, Body: fs.createReadStream(file),
      ContentType: file.endsWith('.webm') ? 'video/webm' : file.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg',
      CacheControl: 'public, max-age=86400'
    }, queueSize: 2, partSize: 16 * 1024 ** 2, leavePartsOnError: false });
    let lastPercent = -1;
    upload.on('httpUploadProgress', progress => {
      const percent = Math.floor((progress.loaded || 0) / size * 100);
      if (percent >= lastPercent + 10) { lastPercent = percent; console.log(`${key}: ${percent}%`); }
    });
    await upload.done();
    console.log(`${++done}/${files.length} Uploaded: ${key}`);
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
