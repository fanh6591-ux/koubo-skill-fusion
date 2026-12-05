#!/usr/bin/env node
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import crypto from 'node:crypto';
const argv=process.argv.slice(2),arg=n=>{const i=argv.indexOf(n);if(i<0||!argv[i+1])throw Error(`Required ${n}`);return path.resolve(argv[i+1]);};
const source=arg('--source'),project=arg('--project'),output=arg('--output'),input=JSON.parse(fs.readFileSync(project)),base=path.dirname(project);
if(fs.existsSync(output)&&!argv.includes('--overwrite'))throw Error(`Output exists: ${output}; use --overwrite explicitly`);
const src=path.join(source,'skills/whiteboard-video'),work=output+'.work',rt=path.join(work,'runtime'),ep=path.join(work,'episode');
fs.mkdirSync(rt,{recursive:true});fs.mkdirSync(ep,{recursive:true});
for(const name of ['lib','assets'])fs.cpSync(path.join(src,name),path.join(rt,name),{recursive:true});
if(!fs.existsSync(path.join(rt,'node_modules')))fs.symlinkSync(path.join(src,'node_modules'),path.join(rt,'node_modules'),'dir');
const cfg=JSON.parse(fs.readFileSync(path.join(src,'config.json')));cfg.dirs={projects:work,build:path.join(work,'build')};cfg.render={...cfg.render,fps:input.fps||25,leadSeconds:0,holdSeconds:0,workers:1};cfg.brand.watermark.enabled=false;cfg.brand.endCard.enabled=false;cfg.captions.enabled=true;cfg.captions.leadSeconds=0;cfg.captions.tailSeconds=0;
fs.writeFileSync(path.join(rt,'config.json'),JSON.stringify(cfg,null,2));
const cmds=[];
for(const scene of input.scenes){
 if(!/^[a-z0-9-]+$/.test(scene.id))throw Error('Scene ID must be simple');
 cmds.push(`{const s=new Scene(${JSON.stringify(scene.id)},${JSON.stringify(scene.beats.map(b=>b.text).join('|'))});`);
 for(const beat of scene.beats){cmds.push('s.nextBeat();');for(const op of beat.elements){if(!['text','rect','ellipse','arrow','line','person','robot'].includes(op.op))throw Error('Unsupported drawing operation');cmds.push(`s[${JSON.stringify(op.op)}](...${JSON.stringify(op.args)});`);}}
 cmds.push('scenes.push(s);}');
}
fs.writeFileSync(path.join(ep,'scenes.cjs'),`const {Scene,C,build}=require(${JSON.stringify(path.join(rt,'lib/scene-dsl.js'))}).use(__dirname);const scenes=[];\n${cmds.join('\n')}\nbuild(__dirname,scenes);`);
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit',env:{...process.env,HOME:process.env.HOME||'/root'}});if(r.status!==0)throw Error(`${cmd} exit ${r.status}`);};
run('node',[path.join(ep,'scenes.cjs')]);
const aud=path.join(work,'build/episode/work/audio');fs.mkdirSync(aud,{recursive:true});
for(const s of input.scenes){fs.copyFileSync(path.resolve(base,s.audio),path.join(aud,s.id+'.wav'));const info={duration:s.duration,segmentStarts:s.beats.map(b=>b.start),segments:s.beats.map(b=>b.text+'。'),wordList:s.beats.map(b=>({w:b.text+'。',s:b.start,e:b.end})),timing_provenance:'Supplied original recording phrase intervals; not fabricated TTS word-level timing'};fs.writeFileSync(path.join(aud,s.id+'.json'),JSON.stringify(info,null,2));}
run('node',[path.join(rt,'lib/render.js'),ep]);
fs.copyFileSync(path.join(work,'build/episode/work/out/master.mp4'),output);
run('ffmpeg',['-v','error','-i',output,'-f','null','-']);
for(const [name,t] of [['first',.04],['mid',input.scenes[0].duration/2],['last',input.scenes[0].duration-.04]])run('ffmpeg',['-v','error','-y','-ss',String(t),'-i',output,'-frames:v','1',output.replace(/\.mp4$/,`-${name}.png`)]);
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const receipt={engine:'simon-skills',route:'Native whiteboard-video Scene DSL + rough.js progressive drawing + Playwright/FFmpeg render.js',native_entry_sha256:sha(path.join(src,'lib/render.js')),output_sha256:sha(output),project_sha256:sha(project),native_code_modified:false,config_changes:['25fps, one worker, zero lead/hold','brand watermark/end-card disabled','supplied original recording timing, no TTS call'],visual_review:'pending'};fs.writeFileSync(output.replace(/\.mp4$/,'.receipt.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
