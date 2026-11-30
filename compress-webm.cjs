const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const skipDuplicate = require('./project-dedup.cjs');
const externalLinks = require('./project-links.js');

const root = __dirname;
const bin = 'C:/Users/ASUS/AppData/Local/Microsoft/WinGet/Packages/BtbN.FFmpeg.GPL.5.1_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-n5.1.6-16-g6e63e49496-win64-gpl-5.1/bin';
const statusFile = path.join(root, 'webm-compression-status.json');
const outputRoot = path.join(root, 'webm-compressed');
const limit = 95 * 1024 * 1024;
const inputs = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.mp4$/i.test(e.name)) {
      const rel = path.relative(path.join(root, 'projects'), p).split(path.sep).join('/');
      if (!skipDuplicate(rel) && !externalLinks[rel.replace(/\.mp4$/i, '').toLowerCase()]) inputs.push(p);
    }
  }
}
for (const folder of ['company profile', 'dokumentasi event', 'konten instagram', 'film']) walk(path.join(root, 'projects', folder));
for (const name of ['Nais Pictures Showreel 2025.mp4', 'Ruang Aman Bersama.mp4']) {
  const p = path.join(root, 'projects', name);
  if (fs.existsSync(p)) inputs.push(p);
}
function run(cmd, args) {
  return spawnSync(path.join(bin, cmd), args, { encoding: 'utf8', windowsHide: true, maxBuffer: 1024 * 1024 });
}
function probe(p) {
  const r = run('ffprobe.exe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', p]);
  if (r.status !== 0) throw new Error(r.stderr || 'ffprobe failed');
  return JSON.parse(r.stdout);
}
const state = { running: true, total: inputs.length, completed: 0, failed: [], current: null, startedAt: new Date().toISOString() };
const save = () => fs.writeFileSync(statusFile, JSON.stringify(state, null, 2));
save();
for (const input of inputs) {
  const rel = path.relative(path.join(root, 'projects'), input);
  const output = path.join(outputRoot, rel.replace(/\.mp4$/i, '.webm'));
  const partial = output + '.retry.partial';
  state.current = rel; save();
  try {
    const source = probe(input);
    const duration = Number(source.format.duration);
    const video = source.streams.find(s => s.codec_type === 'video');
    const hasAudio = source.streams.some(s => s.codec_type === 'audio');
    if (!Number.isFinite(duration) || duration <= 0 || !video) throw new Error('Invalid source');
    if (fs.existsSync(output)) {
      const old = probe(output);
      if (fs.statSync(output).size < limit && Math.abs(Number(old.format.duration) - duration) < 1 && (!hasAudio || old.streams.some(s => s.codec_type === 'audio'))) { state.completed++; save(); continue; }
      throw new Error('Existing output needs review; not overwritten');
    }
    if (fs.existsSync(partial)) throw new Error('Partial output exists; not overwritten');
    fs.mkdirSync(path.dirname(output), { recursive: true });
    const bitrate = Math.max(100000, Math.min(4500000, Math.floor((55 * 1024 * 1024 * 8 / duration) - (hasAudio ? 160000 : 0))));
    const r = run('ffmpeg.exe', ['-nostdin', '-n', '-v', 'error', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libvpx-vp9', '-b:v', String(bitrate), '-maxrate', String(bitrate), '-bufsize', String(bitrate * 2), '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-c:a', 'libopus', '-b:a', '160k', '-f', 'webm', partial]);
    if (r.status !== 0) throw new Error(r.stderr || 'ffmpeg failed');
    const result = probe(partial);
    const v = result.streams.find(s => s.codec_type === 'video');
    if (!v || v.width !== video.width || v.height !== video.height || Math.abs(Number(result.format.duration) - duration) > 1 || (hasAudio && !result.streams.some(s => s.codec_type === 'audio')) || fs.statSync(partial).size >= limit) throw new Error('Output did not pass duration, resolution, audio or size checks');
    fs.renameSync(partial, output);
    state.completed++;
  } catch (e) { state.failed.push({ file: rel, error: e.message }); }
  save();
}
state.current = null; state.running = false; state.finishedAt = new Date().toISOString(); save();
