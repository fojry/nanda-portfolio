const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const isDuplicate = require('./project-dedup.cjs');
const root = __dirname;
const sourceRoot = path.join(root, 'playback');
const manifestPath = path.join(root, 'video-optimization-manifest.json');
const statusPath = path.join(root, 'video-optimization-status.json');
if (fs.existsSync(statusPath)) {
  const previous = JSON.parse(fs.readFileSync(statusPath, 'utf8'));
  if (previous.running && previous.pid !== process.pid) {
    let alive = false;
    try { process.kill(previous.pid, 0); alive = true; } catch {}
    if (alive) throw new Error('Optimization is already running. Check optimization-progress.html.');
  }
}
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const walk = directory => fs.readdirSync(directory, {withFileTypes:true}).flatMap(entry => {
  const file = path.join(directory, entry.name);
  return entry.isDirectory() ? walk(file) : /\.mp4$/i.test(file) ? [file] : [];
});
const files = walk(sourceRoot).filter(file => !isDuplicate(path.relative(sourceRoot, file)));
const runSync = args => {
  const result = spawnSync('ffmpeg', args, {windowsHide:true, encoding:'utf8', maxBuffer:8*1024*1024});
  if (result.status !== 0) throw new Error(result.stderr || 'FFmpeg failed');
  return result;
};
const probe = file => {
  const result = spawnSync('ffprobe', ['-v','error','-show_format','-show_streams','-of','json',file], {windowsHide:true,encoding:'utf8'});
  if (result.status !== 0) throw new Error(result.stderr || 'Cannot inspect video');
  return JSON.parse(result.stdout);
};
const signature = file => {const stat=fs.statSync(file);return `${stat.size}:${stat.mtimeMs}`;};
const state = {pid:process.pid,running:true,total:files.length,done:0,current:null,currentPercent:0,originalBytes:files.reduce((n,f)=>n+fs.statSync(f).size,0),resultBytes:0,failed:[],updatedAt:null};
const save = () => {state.updatedAt=new Date().toISOString();fs.writeFileSync(statusPath,JSON.stringify(state,null,2));};
const audioHash = file => runSync(['-v','error','-nostdin','-i',file,'-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-']).stdout.trim();
const fileHash = file => new Promise((resolve,reject) => {
  const hash=crypto.createHash('sha256');
  fs.createReadStream(file).on('data',chunk=>hash.update(chunk)).on('error',reject).on('end',()=>resolve(hash.digest('hex')));
});
const encode = (file, output, duration) => new Promise((resolve,reject) => {
  const child = spawn('ffmpeg', ['-hide_banner','-loglevel','error','-nostdin','-y','-i',file,
    '-map','0:v:0','-map','0:a:0','-c:v','libx264','-preset','fast','-crf','18','-threads','6',
    '-c:a','copy','-movflags','+faststart','-progress','pipe:1','-f','mp4',output],
    {windowsHide:true,stdio:['ignore','pipe','pipe']});
  let errors='',buffer='';
  child.stderr.on('data',data=>{errors=(errors+data.toString()).slice(-12000);});
  child.stdout.on('data',data=>{
    buffer+=data.toString();
    const lines=buffer.split('\n');buffer=lines.pop();
    for(const line of lines){const match=line.match(/^out_time_us=(\d+)/);if(match){state.currentPercent=Math.min(99,Math.floor(Number(match[1])/1e6/duration*100));save();}}
  });
  child.on('error',reject);
  child.on('close',code=>code===0?resolve():reject(new Error(errors||`FFmpeg exited ${code}`)));
});
(async()=>{
  save();
  const limitIndex=process.argv.indexOf('--limit');
  const limit=limitIndex>=0?Number(process.argv[limitIndex+1]):Infinity;
  let processed=0;
  for(const file of files){
    const relative=path.relative(sourceRoot,file).split(path.sep).join('/');
    const output=path.join(root,'optimized',relative);
    if(manifest[relative]?.signature===signature(file)&&fs.existsSync(output)){
      state.done++;state.resultBytes+=fs.statSync(output).size;continue;
    }
    if(processed>=limit)break;
    state.current=relative;state.currentPercent=0;save();
    const candidate=path.join(path.dirname(output),'.candidate-'+crypto.createHash('sha256').update(relative).digest('hex').slice(0,16)+'.mp4');
    try{
      fs.mkdirSync(path.dirname(output),{recursive:true});
      const source=probe(file);const duration=Number(source.format.duration);
      const started=Date.now();
      if(process.argv.includes('--recover-originals')){
        if(!source.streams.some(s=>s.codec_type==='video')||!source.streams.some(s=>s.codec_type==='audio'))throw new Error('Source video/audio stream missing');
        fs.copyFileSync(file,candidate);
        const sourceHash=await fileHash(file);
        if(sourceHash!==await fileHash(candidate))throw new Error('Recovery checksum mismatch');
        fs.renameSync(candidate,output);
        manifest[relative]={signature:signature(file),sourceBytes:fs.statSync(file).size,outputBytes:fs.statSync(output).size,ssim:1,audioIdentical:true,compressed:false,sourceIdentical:true,sha256:sourceHash,reason:'Original retained after optimization validation failure',seconds:(Date.now()-started)/1000};
        fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2));
        state.done++;state.resultBytes+=fs.statSync(output).size;processed++;save();
        console.log(`${state.done}/${files.length} ${relative} | original retained, video and audio byte-identical`);
        continue;
      }
      await encode(file,candidate,duration);
      const result=probe(candidate);
      const a=source.streams.find(s=>s.codec_type==='video'),b=result.streams.find(s=>s.codec_type==='video');
      if(!b||a.width!==b.width||a.height!==b.height||a.avg_frame_rate!==b.avg_frame_rate||Math.abs(duration-Number(result.format.duration))>.1)throw new Error('Resolution, frame rate, or duration changed');
      if(audioHash(file)!==audioHash(candidate))throw new Error('Audio packet checksum changed');
      // Sample every 60 frames at matching positions; never resize for scoring.
      const quality=runSync(['-hide_banner','-nostdin','-i',file,'-i',candidate,'-filter_complex',
        "[0:v]select='not(mod(n,60))',setpts=PTS-STARTPTS[a];[1:v]select='not(mod(n,60))',setpts=PTS-STARTPTS[b];[a][b]ssim",
        '-an','-f','null','-']);
      const match=quality.stderr.match(/All:([\d.]+)/g)?.pop();
      const ssim=match?Number(match.slice(4)):0;
      const smaller=fs.statSync(candidate).size<fs.statSync(file).size;
      const accepted=ssim>=.985&&smaller;
      if(accepted)fs.renameSync(candidate,output);
      else{fs.copyFileSync(file,candidate);fs.renameSync(candidate,output);}
      manifest[relative]={signature:signature(file),sourceBytes:fs.statSync(file).size,outputBytes:fs.statSync(output).size,ssim,audioIdentical:true,compressed:accepted,seconds:(Date.now()-started)/1000};
      fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2));
      state.done++;state.resultBytes+=fs.statSync(output).size;processed++;
      console.log(`${state.done}/${files.length} ${relative} | SSIM ${ssim.toFixed(5)} | audio identical | ${accepted?'compressed':'original retained'} | ${Math.round((1-fs.statSync(output).size/fs.statSync(file).size)*100)}% smaller`);
    }catch(error){state.failed.push({file:relative,error:error.message});console.error(relative+': '+error.message);}
    save();
  }
  state.running=false;state.current=null;state.currentPercent=100;save();
  console.log(`Finished ${state.done}/${state.total}; failures: ${state.failed.length}`);
})().catch(error=>{state.running=false;state.failed.push({error:error.message});save();console.error(error.message);process.exitCode=1;});
