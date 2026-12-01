const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = __dirname;
const inputDir = path.join(root, 'mp4-compatible');
const outputDir = path.join(root, 'mp4-low-bitrate');
const statusPath = path.join(root, 'low-bitrate-status.json');
const walk = (dir, prefix = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const rel = path.join(prefix, e.name);
  return e.isDirectory() ? walk(path.join(dir, e.name), rel) : /\.mp4$/i.test(e.name) ? [rel] : [];
});
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height', '-of', 'json', file]);
  if (r.status !== 0) throw new Error(r.stderr || 'ffprobe failed');
  return JSON.parse(r.stdout);
}
function audioHash(file) {
  const r = run('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-']);
  if (r.status !== 0) throw new Error(r.stderr || 'Audio verification failed');
  return r.stdout.trim();
}
const files = walk(inputDir).sort((a, b) => Number(!a.startsWith('dokumentasi event' + path.sep)) - Number(!b.startsWith('dokumentasi event' + path.sep)));
const state = { running: true, total: files.length, completed: 0, failed: [], current: null };
const save = () => fs.writeFileSync(statusPath, JSON.stringify(state, null, 2));
save();
for (const rel of files) {
  state.current = rel; save();
  try {
    const source = path.join(inputDir, rel), output = path.join(outputDir, rel), temp = output + '.' + process.pid + '.partial';
    const before = probe(source), v = before.streams.find(s => s.codec_type === 'video'), a = before.streams.find(s => s.codec_type === 'audio');
    if (!v) throw new Error('Missing video stream');
    if (fs.existsSync(output)) {
      const existing = probe(output), ev = existing.streams.find(s => s.codec_type === 'video');
      if (!ev || ev.width !== v.width || ev.height !== v.height || Math.abs(Number(existing.format.duration) - Number(before.format.duration)) > 1 || (a && (!existing.streams.some(s => s.codec_type === 'audio') || audioHash(source) !== audioHash(output)))) throw new Error('Existing output failed validation');
      state.completed++; save(); continue;
    }
    if (fs.existsSync(temp)) throw new Error('Partial output already exists; not overwriting');
    fs.mkdirSync(path.dirname(output), { recursive: true });
    const r = run('ffmpeg', ['-nostdin', '-n', '-v', 'error', '-i', source, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '400k', '-maxrate', '400k', '-bufsize', '800k', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-f', 'mp4', temp]);
    if (r.status !== 0) throw new Error(r.stderr || 'Conversion failed');
    const after = probe(temp), resultVideo = after.streams.find(s => s.codec_type === 'video'), resultAudio = after.streams.find(s => s.codec_type === 'audio');
    if (!resultVideo || resultVideo.width !== v.width || resultVideo.height !== v.height || Math.abs(Number(after.format.duration) - Number(before.format.duration)) > 1 || (a && (!resultAudio || audioHash(source) !== audioHash(temp)))) throw new Error('Video or audio validation failed');
    fs.renameSync(temp, output); state.completed++;
  } catch (err) { state.failed.push({ file: rel, error: err.message }); }
  save();
}
state.running = false; state.current = null; save();
