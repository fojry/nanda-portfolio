const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = __dirname;
const bin = 'C:/Users/ASUS/AppData/Local/Microsoft/WinGet/Packages/BtbN.FFmpeg.GPL.5.1_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-n5.1.6-16-g6e63e49496-win64-gpl-5.1/bin';
const dest = path.join(root, 'mp4-compatible');
const status = path.join(root, 'compatible-video-status.json');
function walk(dir, rel = '') { return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => { const r=path.join(rel,e.name),p=path.join(dir,e.name); return e.isDirectory() ? walk(p,r) : /\.webm$/i.test(e.name) ? [r] : []; }); }
function run(exe,args) { return spawnSync(path.join(bin,exe),args,{encoding:'utf8',windowsHide:true,maxBuffer:1048576}); }
function probe(p) { const r=run('ffprobe.exe',['-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height','-of','json',p]); if(r.status!==0) throw new Error(r.stderr); return JSON.parse(r.stdout); }
const inputs=walk(path.join(root,'webm-compressed'));
const state={running:true,total:inputs.length,completed:0,failed:[],current:null};
const save=()=>fs.writeFileSync(status,JSON.stringify(state,null,2)); save();
for(const rel of inputs) {
  state.current=rel; save();
  try {
    const mp4rel=rel.replace(/\.webm$/i,'.mp4');
    const candidates=['optimized','playback','projects'].map(d=>path.join(root,d,mp4rel));
    const source=candidates.find(p=>fs.existsSync(p));
    if(!source) throw new Error('Original video not found');
    const meta=probe(source), duration=Number(meta.format.duration), v=meta.streams.find(s=>s.codec_type==='video'), a=meta.streams.find(s=>s.codec_type==='audio');
    if(!v||!duration) throw new Error('Invalid source');
    const output=path.join(dest,mp4rel), tmp=output+'.partial';
    if(fs.existsSync(output)) { const m=probe(output); if(fs.statSync(output).size<95*1024*1024&&Math.abs(Number(m.format.duration)-duration)<1&&(!a||m.streams.some(s=>s.codec_type==='audio'))) {state.completed++;save();continue;} throw new Error('Existing output needs review'); }
    if(fs.existsSync(tmp)) throw new Error('Partial output exists');
    fs.mkdirSync(path.dirname(output),{recursive:true});
    if(v.codec_name==='h264'&&(!a||a.codec_name==='mp3')&&fs.statSync(source).size<95*1024*1024) fs.copyFileSync(source,tmp,fs.constants.COPYFILE_EXCL);
    else {
      const rate=Math.max(150000,Math.min(5000000,Math.floor(55*1024*1024*8/duration-(a?192000:0))));
      const r=run('ffmpeg.exe',['-nostdin','-n','-v','error','-i',source,'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','veryfast','-b:v',String(rate),'-maxrate',String(rate),'-bufsize',String(rate*2),'-pix_fmt','yuv420p','-c:a','libmp3lame','-b:a','192k','-movflags','+faststart','-f','mp4',tmp]);
      if(r.status!==0) throw new Error(r.stderr||'Conversion failed');
    }
    const result=probe(tmp), video=result.streams.find(s=>s.codec_type==='video');
    if(!video||video.width!==v.width||video.height!==v.height||Math.abs(Number(result.format.duration)-duration)>1||(a&&!result.streams.some(s=>s.codec_type==='audio'))||fs.statSync(tmp).size>=95*1024*1024) throw new Error('Validation failed');
    fs.renameSync(tmp,output);state.completed++;
  } catch(e) { state.failed.push({file:rel,error:e.message}); }
  save();
}
state.running=false;state.current=null;save();
