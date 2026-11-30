const fs = require('node:fs');
const path = require('node:path');
const { spawnSync, spawn } = require('node:child_process');
const root = __dirname;
const bin = 'C:/Users/ASUS/AppData/Local/Microsoft/WinGet/Packages/BtbN.FFmpeg.GPL.5.1_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-n5.1.6-16-g6e63e49496-win64-gpl-5.1/bin';
const log = message => fs.appendFileSync(path.join(root, 'webm-conversion.log'), `${new Date().toISOString()} ${message}\n`);
const statusPath = path.join(root, 'webm-conversion-status.json');
const manifestPath = path.join(root, 'webm-conversion-completed.json');
const completed = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : /\.(mp4|mov|m4v|avi|mkv)$/i.test(file) ? [file] : [];
});
function probe(file) {
  const result = spawnSync(path.join(bin, 'ffprobe.exe'), ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(result.stderr || 'ffprobe failed');
  return JSON.parse(result.stdout);
}
function encode(args) {
  return new Promise((resolve, reject) => {
    const fd = fs.openSync(path.join(root, 'webm-conversion-errors.log'), 'a');
    const child = spawn(path.join(bin, 'ffmpeg.exe'), args, { windowsHide: true, stdio: ['ignore', 'ignore', fd] });
    child.once('error', error => { fs.closeSync(fd); reject(error); });
    child.once('exit', code => { fs.closeSync(fd); code === 0 ? resolve() : reject(new Error(`FFmpeg exit ${code}`)); });
  });
}
(async () => {
  const files = walk(path.join(root, 'projects'));
  const state = { pid: process.pid, total: files.length, done: 0, failed: [], current: null, running: true };
  const save = () => fs.writeFileSync(statusPath, JSON.stringify(state, null, 2));
  save();
  for (const file of files) {
    const output = file.replace(/\.[^.]+$/, '.webm');
    const temp = output + '.partial';
    const stat = fs.statSync(file);
    const signature = `${stat.size}:${stat.mtimeMs}`;
    state.current = file;
    save();
    try {
      if (completed[file] === signature && fs.existsSync(output)) {
        probe(output);
        state.done++;
        continue;
      }
      if (fs.existsSync(output)) fs.renameSync(output, `${output}.unverified-${Date.now()}`);
      const source = probe(file);
      log(`START ${file}`);
      await encode(['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', file,
        '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libvpx-vp9', '-crf', '18', '-b:v', '0',
        '-row-mt', '1', '-threads', '6', '-cpu-used', '4', '-c:a', 'libopus', '-b:a', '160k', '-f', 'webm', temp]);
      const result = probe(temp);
      const srcVideo = source.streams.find(s => s.codec_type === 'video');
      const dstVideo = result.streams.find(s => s.codec_type === 'video');
      if (!dstVideo || dstVideo.codec_name !== 'vp9' || srcVideo.width !== dstVideo.width || srcVideo.height !== dstVideo.height) throw new Error('Video validation failed');
      if (Math.abs(Number(source.format.duration) - Number(result.format.duration)) > 1) throw new Error('Duration validation failed');
      await encode(['-v', 'error', '-xerror', '-nostdin', '-i', temp, '-f', 'null', '-']);
      fs.renameSync(temp, output);
      completed[file] = signature;
      fs.writeFileSync(manifestPath, JSON.stringify(completed, null, 2));
      state.done++;
      log(`DONE ${output}`);
    } catch (error) {
      state.failed.push({ file, error: error.message });
      log(`FAIL ${file}: ${error.message}`);
    } finally { save(); }
  }
  state.current = null;
  state.running = false;
  save();
  log(`FINISHED ${state.done}/${state.total}, failed=${state.failed.length}`);
})().catch(error => { log(`FATAL ${error.stack}`); process.exitCode = 1; });
