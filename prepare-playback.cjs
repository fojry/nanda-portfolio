const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = __dirname;
const sourceRoot = path.join(root, 'projects');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : /\.mp4$/i.test(file) ? [file] : [];
});
const files = walk(sourceRoot);
let done = 0;
for (const file of files) {
  const relative = path.relative(sourceRoot, file);
  const output = path.join(root, 'playback', relative);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (!fs.existsSync(output)) {
    const temp = output + '.partial';
    const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
      '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'copy',
      '-c:a', 'libmp3lame', '-q:a', '2', '-movflags', '+faststart', '-f', 'mp4', temp], { windowsHide: true, encoding: 'utf8' });
    if (result.status !== 0) throw new Error(relative + ': ' + result.stderr);
    const check = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'json', temp], { windowsHide: true, encoding: 'utf8' });
    if (check.status !== 0) throw new Error('Invalid output: ' + relative);
    const streams = JSON.parse(check.stdout).streams;
    if (!streams.some(s => s.codec_type === 'video') || streams.some(s => s.codec_type === 'audio' && s.codec_name !== 'mp3')) throw new Error('Codec validation failed: ' + relative);
    fs.renameSync(temp, output);
  }
  console.log(`${++done}/${files.length} ${relative}`);
}
console.log('Playback copies ready. Originals preserved.');
