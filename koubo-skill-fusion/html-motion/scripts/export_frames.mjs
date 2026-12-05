#!/usr/bin/env node
/** Export reviewed, local IsaacPaperMotion DOM at fixed timestamps. Silent video. */
import {parseArgs} from 'node:util';
import {spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile, writeFile, mkdir, mkdtemp, rm, lstat, realpath, link, rename, readdir} from 'node:fs/promises';
import path from 'node:path';
import {once} from 'node:events';

const sha = data => createHash('sha256').update(data).digest('hex');
const assert = (ok, message) => {if (!ok) throw Error(message);};
const options = {
  url:{type:'string'}, html:{type:'string'}, selector:{type:'string'}, out:{type:'string'},
  fps:{type:'string',default:'30'}, duration:{type:'string'}, width:{type:'string',default:'720'},
  height:{type:'string'}, chromium:{type:'string'}, ffmpeg:{type:'string',default:'ffmpeg'},
  ffprobe:{type:'string',default:'ffprobe'}, overwrite:{type:'boolean',default:false},
  help:{type:'boolean',default:false},
};
const {values:a} = parseArgs({options,allowPositionals:false,strict:true});
if (a.help) {
  console.log(`Usage: node export_frames.mjs (--html local/index.html | --url http://127.0.0.1:PORT/index.html)
  --selector '[data-paper-scene][data-scene-id="paper-unpack"]' --out unpack.mp4
  [--fps 30] [--duration 10.5] [--width 720] [--height PIXELS]
  [--chromium /usr/bin/chromium] [--overwrite]
Duration is seconds; omitted = data-duration-ms / 1000. Width includes 16px padding.
Exports silent H.264 plus OUT.receipt.json and OUT.evidence/ (PNG/hash proofs).
Existing output, receipt or evidence is refused unless --overwrite is explicit.
Only reviewed local HTML; local server/resources are served or loaded on loopback.
Browser, ffmpeg and ffprobe are required. Install npm dependencies with npm ci.`);
  process.exit(0);
}
let browser, context, server, encoder, work, signal;
let encoderResult, renderErrors=[], blocked=[], responses=[], styleHashes=[];
const abort = () => {signal = new Error('Interrupted; prior outputs are preserved'); encoder?.kill('SIGTERM'); browser?.close().catch(()=>{});};
process.once('SIGINT',abort); process.once('SIGTERM',abort);
async function exists(p) {try {await lstat(p); return true;} catch(e) {if(e.code==='ENOENT')return false;throw e;}}
async function serveFile(file) {
  const input=await realpath(file), base=path.dirname(input);
  const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css', '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
  server=createServer(async(req,res)=>{
    try {
      if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return;}
      const url=new URL(req.url,'http://127.0.0.1'), rel=decodeURIComponent(url.pathname);
      const target=await realpath(path.resolve(base,'.'+rel));
      if (target!==base && !target.startsWith(base+path.sep)) {res.writeHead(403).end();return;}
      const bytes=await readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(req.method==='HEAD'?undefined:bytes);
    }catch {res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return `http://127.0.0.1:${server.address().port}/${encodeURIComponent(path.basename(input))}`;
}
function tool(cmd,args) {
  const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:8*1024*1024,timeout:120000});
  if(r.error)throw r.error;
  assert(r.status===0,`${path.basename(cmd)} failed: ${(r.stderr||'').slice(-6000)}`);
  return r.stdout;
}
async function commit(outputs) {
  // Back up only at commit time. Failed capture never touches prior outputs.
  const backups=[], installed=[];
  try {
    if(a.overwrite)for(let i=0;i<outputs.length;i++) {
      const dest=outputs[i][1]; if(await exists(dest)){const backup=path.join(work,`backup-${i}`);await rename(dest,backup);backups.push([backup,dest]);}
    }
    for (const [src,dest,isDir] of outputs) {
      if(isDir) {
        // Reserve a directory atomically so a concurrent export cannot be overwritten.
        await mkdir(dest);installed.push(dest);
        for (const name of await readdir(src))await link(path.join(src,name),path.join(dest,name));
      } else {await link(src,dest);installed.push(dest);}
    }
  }catch(e) {
    for(const dest of installed.reverse())await rm(dest,{recursive:true,force:true});
    for(const [backup,dest] of backups.reverse())await rename(backup,dest);
    throw e;
  }
}
try {
  assert(Boolean(a.url)!==Boolean(a.html),'Provide exactly one of --url or --html');
  assert(a.out && a.selector,'--out and --selector are required');
  const out=path.resolve(a.out), evidence=out+'.evidence', receipt=out+'.receipt.json';
  assert(path.extname(out)==='.mp4','--out must end in .mp4');
  assert(!a.html||path.resolve(a.html)!==out,'input and output must differ');
  for(const target of [out,receipt,evidence])assert(a.overwrite||!await exists(target),`Refusing existing output: ${target}; use --overwrite explicitly`);
  const fps=Number(a.fps), width=Number(a.width), requestedHeight=a.height?Number(a.height):null;
  assert(Number.isInteger(fps)&&fps>=1&&fps<=60,'fps must be an integer between 1 and 60');
  assert(Number.isInteger(width)&&width>=240&&width<=2160&&width%2===0,'width must be an even integer, 240–2160');
  assert(requestedHeight===null||(Number.isInteger(requestedHeight)&&requestedHeight>=240&&requestedHeight<=3840&&requestedHeight%2===0),'height must be an even integer, 240–3840');
  const chromiumPath=a.chromium||process.env.CHROMIUM_PATH;
  assert(chromiumPath,'Set --chromium or CHROMIUM_PATH to a local Chromium executable');
  const ffmpegVersion=tool(a.ffmpeg,['-version']).split('\n')[0];tool(a.ffprobe,['-version']);
  // Validate local input before loading a browser or preparing any output files.
  let url=a.html?await serveFile(path.resolve(a.html)):a.url;
  const parsed=new URL(url);
  assert(parsed.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(parsed.hostname),'Only loopback HTTP URLs are accepted');
  assert(!parsed.username&&!parsed.password,'URL credentials are not accepted');
  const origin=parsed.origin;
  const {chromium}=await import('playwright-core');
  await mkdir(path.dirname(out),{recursive:true});
  work=await mkdtemp(path.join(path.dirname(out),'.isaac-export-'));
  const tmpMovie=path.join(work,'movie.mp4'), tmpReceipt=path.join(work,'receipt.json'), tmpEvidence=path.join(work,'evidence');
  await mkdir(tmpEvidence);
  browser=await chromium.launch({executablePath:chromiumPath,headless:true,args:['--disable-dev-shm-usage','--no-sandbox']});
  context=await browser.newContext({viewport:{width:Math.max(1100,width+64),height:Math.max(900,requestedHeight||900)},deviceScaleFactor:1,acceptDownloads:false,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===origin || ['data:','blob:'].includes(u.protocol))await route.continue();
    else {blocked.push(route.request().url());await route.abort('blockedbyclient');}
  });
  await context.routeWebSocket('**/*', ws=>{blocked.push('websocket:'+ws.url());ws.close();});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',err=>renderErrors.push(err.message));
  page.on('response',res=>{
    responses.push((async()=>{
      assert(res.status()<400,`Local resource HTTP ${res.status()}: ${new URL(res.url()).pathname}`);
      const body=await res.body();return {resource:new URL(res.url()).pathname,sha256:sha(body),bytes:body.length};
    })().then(value=>({value})).catch(error=>({error:error.message})));
  });
  const response=await page.goto(url,{waitUntil:'load'});assert(response?.ok(),'HTML did not load');
  await page.waitForFunction(()=>window.IsaacPaperMotion?.ready===true);
  const scene=page.locator(a.selector);
  assert(await scene.count()===1,'selector must match exactly one scene');
  const source=await scene.elementHandle();
  const metadata=await source.evaluate(el=>{
    if(!el.matches('[data-paper-scene]'))throw Error('selector must identify [data-paper-scene] root');
    const api=window.IsaacPaperMotion;
    if(typeof api.pause!=='function'||typeof api.seek!=='function')throw Error('pause/seek API missing');
    api.pause(el);api.seek(el,0);
    return {id:el.dataset.sceneId,kind:el.dataset.kind,duration_ms:Number(el.dataset.durationMs),renderer_version:api.version||null,article_id:el.closest('[data-isaac-lesson]')?.dataset.isaacLesson||'export'};
  });
  const duration=a.duration===undefined?metadata.duration_ms/1000:Number(a.duration);
  assert(Number.isFinite(duration)&&duration>=.1&&duration<=120,'duration must be 0.1–120 seconds, or a valid data-duration-ms');
  assert(Number.isFinite(metadata.duration_ms)&&metadata.duration_ms>0,'scene duration_ms missing or invalid');
  const frameCount=Math.ceil(duration*fps-1e-8);
  // Move the SAME scene node into an isolated article-scoped stage. No replacement renderer.
  await source.evaluate((el,{width,height,articleId})=>{
    const styles=[...document.querySelectorAll('style,link[rel="stylesheet"]')].filter(n=>!n.closest('svg'));
    for(const style of styles)document.head.appendChild(style);
    const bg=getComputedStyle(document.body).backgroundColor;
    document.body.style.cssText=`margin:0;padding:0;background:${bg};`;
    const stage=document.createElement('div');stage.className='ioa-body isaac-lesson';stage.dataset.isaacLesson=articleId;stage.dataset.isaacExport='true';
    stage.style.cssText=`width:${width}px;box-sizing:border-box;padding:16px;background:${bg};display:flow-root;`;
    if(height)stage.style.minHeight=height+'px';
    el.style.cssText+=';width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;';
    el.querySelectorAll('.paper-toggle,[data-motion-controls]').forEach(n=>n.style.setProperty('display','none','important'));
    stage.appendChild(el);document.body.replaceChildren(stage);
  },{width,height:requestedHeight,articleId:metadata.article_id});
  const stage=page.locator('[data-isaac-export="true"]');
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>img.complete?Promise.resolve():img.decode()));
  });
  styleHashes=await page.evaluate(()=>[...document.querySelectorAll('style')].map(n=>n.textContent));
  const bounds=await stage.boundingBox();assert(bounds,'export stage has no geometry');
  assert(bounds.height<=3840,'scene too tall for video export');
  assert(!requestedHeight||bounds.height<=requestedHeight+.1,`content is ${bounds.height}px tall; --height would clip it`);
  const outputWidth=Math.ceil(bounds.width/2)*2, outputHeight=Math.ceil(bounds.height/2)*2;
  // Keep the API-owned node alive offscreen. Each exported frame is a fresh DOM
  // snapshot of that node at the requested pose. Chromium otherwise reuses cached
  // composited/filter surfaces from previous poses, even when DOM hashes match.
  await source.evaluate(el=>{
    const holder=document.createElement('div');holder.className='ioa-body isaac-lesson';
    holder.dataset.isaacLesson='export-source';
    const width=el.getBoundingClientRect().width;
    holder.style.cssText=`position:absolute;left:-10000px;top:0;width:${width}px;pointer-events:none;`;
    holder.appendChild(el);document.body.appendChild(holder);
  });
  async function frame(timeMs) {
    if(signal)throw signal;
    await source.evaluate((el,t)=>{
      window.IsaacPaperMotion.seek(el,t);
      const copy=el.cloneNode(true),ids=new Map();
      for(const node of copy.querySelectorAll('[id]')){ids.set(node.id,'isaac-export-'+node.id);node.id='isaac-export-'+node.id;}
      // Native SVG styles are scoped by ID; clone selectors along with their targets.
      for(const style of copy.querySelectorAll('style')){let css=style.textContent;for(const [oldId,newId] of [...ids].sort((a,b)=>b[0].length-a[0].length)){const escaped=oldId.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');css=css.replace(new RegExp('#'+escaped+'(?![a-zA-Z0-9_-])','g'),'#'+newId);}style.textContent=css;}
      // Isolate SVG paint servers from the connected original definitions.
      for(const node of [copy,...copy.querySelectorAll('*')])for(const attr of [...node.attributes]){
        let value=attr.value.replace(/url\(#([^)]+)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);
        if(['href','xlink:href'].includes(attr.name)&&value.startsWith('#')&&ids.has(value.slice(1)))value='#'+ids.get(value.slice(1));
        if(['aria-labelledby','aria-describedby'].includes(attr.name))value=value.split(/\s+/).map(id=>ids.get(id)||id).join(' ');
        if(value!==attr.value)node.setAttribute(attr.name,value);
      }
      copy.removeAttribute('data-paper-scene'); // Snapshot is never initialized as another live renderer.
      copy.dataset.exportSnapshot='true';
      document.querySelector('[data-isaac-export="true"]').replaceChildren(copy);
    },timeMs);
    return await stage.screenshot({type:'png',animations:'disabled',caret:'hide'});
  }
  const checkAt=Math.floor(frameCount/2)*1000/fps;
  // Reparenting changes SVG filter raster bounds. Prime both poses before proofs;
  // the equality checks below remain strict and run AFTER this documented warm-up.
  await frame(0);await frame(checkAt);await frame(0);
  const zero=await frame(0), middle=await frame(checkAt), rewind=await frame(0), again=await frame(checkAt);
  assert(sha(zero)===sha(rewind),'Non-deterministic seek: frame 0 changed after rewind');
  assert(sha(middle)===sha(again),'Non-deterministic seek: repeated midpoint differs');
  const boundary=await frame(metadata.duration_ms);
  assert(sha(zero)===sha(boundary),'Loop seam failed: seek(duration_ms) differs from seek(0)');
  assert(!renderErrors.length,'Browser errors: '+renderErrors.join('; '));
  assert(!blocked.length,'Page attempted external requests (blocked); use a self-contained reviewed document');
  encoder=spawn(a.ffmpeg,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0',
    '-an','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0:color=0x080808','-c:v','libx264','-threads','2','-crf','18','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',tmpMovie],{stdio:['pipe','ignore','pipe']});
  let stderr='';encoder.stderr.on('data',buf=>stderr=(stderr+buf.toString()).slice(-12000));
  // Always resolve process outcomes; an early ffmpeg failure cannot become an unhandled rejection.
  encoderResult=new Promise(resolve=>{encoder.once('error',error=>resolve({error}));encoder.once('close',(code,signal)=>resolve({code,signal}));});
  encoder.stdin.on('error',()=>{});
  const hashes=[], proofs=[];
  const proofIndices=new Set([0,Math.floor(frameCount/4),Math.floor(frameCount/2),Math.floor(frameCount*3/4),frameCount-1]);
  for(let i=0;i<frameCount;i++) {
    const bytes=await frame(i*1000/fps), hash=sha(bytes);hashes.push(hash);
    if(proofIndices.has(i)) {const filename=`frame-${String(i).padStart(5,'0')}.png`;await writeFile(path.join(tmpEvidence,filename),bytes);proofs.push({frame:i,time_ms:i*1000/fps,file:filename,sha256:hash});}
    assert(encoder.exitCode===null&&!encoder.stdin.destroyed,`ffmpeg exited early: ${stderr}`);
    if(!encoder.stdin.write(bytes)) {
      await Promise.race([once(encoder.stdin,'drain'),encoderResult.then(r=>{throw r.error||Error('ffmpeg exited during input: '+stderr);})]);
    }
  }
  const replayZero=await frame(0),replayMid=await frame(checkAt),replayLast=await frame((frameCount-1)*1000/fps);
  assert(sha(replayZero)===hashes[0],'Export frame 0 changed when replayed');
  assert(sha(replayMid)===hashes[Math.floor(frameCount/2)],'Export midpoint changed when replayed');
  assert(sha(replayLast)===hashes[frameCount-1],'Export last frame changed when replayed');
  encoder.stdin.end();
  const result=await encoderResult;assert(!result.error&&result.code===0,`ffmpeg failed: ${result.error?.message||stderr}`);
  const probe=JSON.parse(tool(a.ffprobe,['-v','error','-count_frames','-show_streams','-show_format','-of','json',tmpMovie]));
  const videos=probe.streams.filter(s=>s.codec_type==='video'), audios=probe.streams.filter(s=>s.codec_type==='audio');
  assert(videos.length===1&&audios.length===0,'expected exactly one video stream and no audio');
  const video=videos[0];
  assert(video.codec_name==='h264'&&video.pix_fmt==='yuv420p','wrong video encoding');
  assert(Number(video.nb_read_frames)===frameCount,'encoded frame count does not match fixed-timestamp capture');
  assert(video.width===outputWidth&&video.height===outputHeight,'encoded dimensions do not match rendered stage');
  assert(Math.abs(Number(video.duration)-frameCount/fps)<.002,'encoded duration mismatch');
  tool(a.ffmpeg,['-hide_banner','-v','error','-xerror','-threads','2','-i',tmpMovie,'-f','null','-']);
  const resources=await Promise.all(responses);
  assert(!resources.some(r=>r.error),'Local resource errors: '+resources.filter(r=>r.error).map(r=>r.error).join('; '));
  assert(!renderErrors.length&&!blocked.length,'Browser error or external request during capture');
  assert(new Set(hashes).size>1,'All captured frames are identical; no motion was demonstrated');
  const receiptData={
    schema:'isaac-motion-export-receipt/1', scene:metadata, audio:'none',
    renderer:'original-dom-svg-isaac-paper-motion', scope:'fixed-time local DOM capture; not upstream Anidoodle rendering',
    capture:{fps,requested_duration_s:duration,encoded_duration_s:frameCount/fps,frames:frameCount,width:video.width,height:video.height,pixel_format:video.pix_fmt,
      timestamps:'frame_index * 1000 / fps; half-open range',svg_filter_cache:'fresh DOM snapshot each frame; SVG IDs/references isolated from original',warmup_ms:[0,checkAt,0],padding_px:16,unique_frame_hashes:new Set(hashes).size},
    checks:{rewind_equal:true,midpoint_repeat_equal:true,loop_boundary_equal:true,export_replay_equal:true,full_decode:true,browser_errors:0,external_requests:0},
    versions:{chromium:browser.version(),node:process.version,ffmpeg:ffmpegVersion},
    movie_sha256:sha(await readFile(tmpMovie)), resources:resources.map(r=>r.value),
    inline_style_sha256:styleHashes.map(sha), proofs, frame_sha256:hashes,
    limits:['Silent rendered scene only; no ASR, TTS, narration or semantic source understanding is inferred.',
      'Exact frame hashes apply to this captured environment; system fonts and browser versions may change them.',
      'Pixel equality validates repeatability, not visual quality, label accuracy or viewing comfort.'],
  };
  await writeFile(tmpReceipt,JSON.stringify(receiptData,null,2)+'\n');
  await context.close();await browser.close();browser=null;context=null;
  if(signal)throw signal;
  await commit([[tmpMovie,out,false],[tmpReceipt,receipt,false],[tmpEvidence,evidence,true]]);
  console.log(JSON.stringify({ok:true,output:out,receipt,evidence,frames:frameCount,width:video.width,height:video.height,duration_s:frameCount/fps,audio:'none',sha256:receiptData.movie_sha256}));
}catch(e) {console.error(e.message);process.exitCode=1;}
finally {
  if(encoder && encoder.exitCode===null){
    encoder.stdin.destroy();encoder.kill('SIGTERM');
    const kill=setTimeout(()=>encoder.kill('SIGKILL'),2000);kill.unref();
    await encoderResult;clearTimeout(kill);
  }
  await context?.close().catch(()=>{});await browser?.close().catch(()=>{});
  if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  if(work)await rm(work,{recursive:true,force:true});
  process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);
}
