// Adapter around the unmodified pinned Anidoodle buildPage + Playwright host.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
const [engineArg,projectArg,outArg,chromeArg]=process.argv.slice(2);
if(!chromeArg)throw Error('usage: node render_anidoodle.mjs ENGINE PROJECT OUTPUT CHROME');
const engine=resolve(engineArg),project=resolve(projectArg),out=resolve(outArg);
if(existsSync(out))throw Error('Refusing existing output');
process.chdir(project);
const req=createRequire(join(engine,'package.json'));
const {buildPage}=await import(pathToFileURL(join(engine,'tools/build-page.mjs')));
const pw=await import(pathToFileURL(join(engine,'tools/adapters/playwright.mjs')));
const env={pw:{lib:req('playwright-core')},browser:{executablePath:resolve(chromeArg)},ffmpeg:{bin:'ffmpeg'}};
const page=await buildPage({entry:'src/hosts/page-scene.ts',out:resolve('dist/scene.html'),title:'scene'});
let session,proc;
try{
 session=await pw.open(env,page.out,{scale:1,workers:1});const meta=await session.info();
 mkdirSync(resolve(out,'..'),{recursive:true});
 const cmd=['-hide_banner','-loglevel','error','-nostdin','-n','-f','image2pipe','-framerate',String(meta.fps),'-c:v','png','-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',out];
 proc=spawn('ffmpeg',cmd,{stdio:['pipe','inherit','inherit']});let failed;
 proc.on('error',e=>{failed=e});proc.stdin.on('error',e=>{failed=e});
 const done=new Promise(resolve=>proc.on('close',resolve));
 const selected=new Set([0,Math.round(meta.durationFrames*.2),Math.round(meta.durationFrames*.5),Math.round(meta.durationFrames*.8),meta.durationFrames-1]);
 const proofs=[],hashes=[];const frameDir=out.replace(/\.mp4$/,'-frames');mkdirSync(frameDir,{recursive:true});
 for(let i=0;i<meta.durationFrames;i++){
  if(failed)throw failed;const frame=await session.frame(i,0);const h=createHash('sha256').update(frame.png).digest('hex');hashes.push(h);
  if(selected.has(i)){const name=join(frameDir,`${i}.png`);writeFileSync(name,frame.png);proofs.push({frame:i,path:name,sha256:h});}
  if(!proc.stdin.write(frame.png))await new Promise((res,rej)=>{const ok=()=>{proc.stdin.off('error',bad);res()};const bad=(e)=>{proc.stdin.off('drain',ok);rej(e)};proc.stdin.once('drain',ok);proc.stdin.once('error',bad)});
 }
 proc.stdin.end();if(await done!==0)throw Error('FFmpeg encode failed');
 const a=await session.frame(Math.floor(meta.durationFrames*.5),0),b=await session.frame(Math.floor(meta.durationFrames*.5),0);
 const deterministic=Buffer.compare(a.png,b.png)===0;if(!deterministic)throw Error('Non-deterministic drawing');
 const receipt={engine:'anidoodle',commit:JSON.parse(readFileSync(join(project,'.koubo-source.json'))).commit,meta,sha256:createHash('sha256').update(readFileSync(out)).digest('hex'),proofs,deterministic,unique_frame_hashes:new Set(hashes).size,on_twos:meta.step===2?hashes.every((h,i)=>i%2===0||h===hashes[i-1]):null,visual_review:'pending'};
 writeFileSync(out+'.receipt.json',JSON.stringify(receipt,null,2)+'\n');
 console.log(JSON.stringify({out,frames:meta.durationFrames,unique_frame_hashes:receipt.unique_frame_hashes,deterministic}));
}finally{if(proc&&!proc.stdin.destroyed)proc.stdin.destroy();if(proc&&proc.exitCode===null)proc.kill();if(session)await session.close();}
