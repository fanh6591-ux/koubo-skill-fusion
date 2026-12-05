#!/usr/bin/env node
// Focused native-contract checks: offline loading, pure-time seek, and input/output ratio.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const root=path.resolve(process.argv[2]||'.');
const {chromium}=await import(pathToFileURL(path.join(root,'runtime/teardown/node_modules/playwright/index.mjs')));
const {serve}=await import(pathToFileURL(path.join(root,'runtime/machine/scripts/lib/serve.mjs')));
const srv=await serve(root);const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const results={};
try{
 for(const name of ['anatomy','teardown','machine']){
  const page=await browser.newPage({viewport:{width:name==='anatomy'?640:480,height:name==='anatomy'?720:640}});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(srv.url)&&!u.startsWith('data:')){external.push(u);return route.abort();}return route.continue();});
  await page.addInitScript(()=>{window.__CAPTURE=true});
  const pagePath=name==='anatomy'?'artifacts/anatomy.html':name==='teardown'?'artifacts/teardown-build/dist/teardown.html':'examples/machine/page.html?film=1&ss=1';
  await page.goto(srv.url+'/'+pagePath);await page.evaluate(()=>document.fonts.ready);
  if(name==='teardown'){
   await page.waitForFunction(()=>window.SIM?.ready);
   const hash=async(t)=>{await page.evaluate(t=>window.SIM.render(t),t);return createHash('sha256').update(await page.screenshot()).digest('hex')};
   const a=await hash(0),b=await hash(2),c=await hash(0);if(a!==c||a===b)throw new Error('teardown pure-time check failed');
   results[name]={native:'runSim → SIM.render(t)',backward_seek_repeatable:a===c,motion_changes_frame:a!==b,hash_t0:a,hash_t2:b};
  }else if(name==='machine'){
   await page.waitForFunction(()=>window.__film?.ready&&window.__film.loaded(),null,{timeout:180000});
   await page.evaluate(()=>{window.__film.start();for(let i=0;i<15;i++)window.__film.step(1/15)});
   const state=await page.evaluate(()=>({duration:window.__film.len,time:window.__lab.time,hero:window.__lab.heroValue,rotations:window.__lab.parts.filter(p=>/输入轮|输出轮/.test(p.name)).map(p=>p.obj.rotation.z),parts:window.__lab.parts.length}));
   if(state.duration!==4||state.hero!==30||state.rotations.length!==2||Math.abs((state.rotations[1]-Math.PI/24)/state.rotations[0]+.5)>1e-6)throw new Error('Machine gear relation check failed');
   results[name]={native:'Lab / GEO.gear / film → __film.step(dt)',state,backward_seek:'unsupported in pinned native API; reload before an earlier time'};
  }else{
   const state=await page.evaluate(()=>({svg:document.querySelectorAll('svg.iso-svg').length,solids:document.querySelectorAll('.iso-solid').length,labels:[...document.querySelectorAll('text')].map(x=>x.textContent),sideways:document.documentElement.scrollWidth>innerWidth+1}));
   if(state.svg!==1||state.solids!==3||state.sideways||!state.labels.includes('02  结构与证据'))throw new Error('Anatomy structure check failed');
   results[name]={native:'iso-kit geometry / plateHtml / pageHtml',state};
  }
  results[name].page_errors=errors;results[name].external_requests=external;
  if(errors.length||external.length)throw new Error(name+' emitted errors or external requests');
  await page.close();
 }
 fs.writeFileSync(path.join(root,'artifacts/page-checks.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
}finally{await browser.close();srv.server.close();}
