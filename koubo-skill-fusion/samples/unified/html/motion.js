/* Original deterministic reveal adapter around native SeeCode SVG geometry. */
window.KouboSceneRenderers={seecode(s,ms){
 const q=((ms%s.duration)+s.duration)%s.duration/s.duration;
 const nodes=[...s.root.querySelectorAll('[data-sc-step]')];
 const max=Math.max(1,...nodes.map(n=>Number(n.dataset.scStep)||1));
 const t=Math.floor(q*180)/180;
 const reset=Math.max(0,Math.min(1,(t-.87)/.10));
 for(const n of nodes){const step=Number(n.dataset.scStep)||1;const start=.04+(step-1)/max*.57;
  const show=Math.max(0,Math.min(1,(t-start)/.08));
  n.setAttribute('opacity',(.14+.86*show*(1-reset)).toFixed(4));
 }
 s.root.dataset.frame=String(Math.floor(t*180));
}};

/* Original SVG adapter of the Koubo paper visual vocabulary. No video/player dependencies. */
(()=>{'use strict';if(window.IsaacPaperMotion)return;
const states=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');let raf=0,last=0;
const clamp=x=>Math.max(0,Math.min(1,x)),p=(t,a,d)=>clamp((t-a)/d),ease=x=>1-Math.pow(1-x,3),lerp=(a,b,t)=>a+(b-a)*t;
function pose(s,key,x,y,r=0,scale=1,opacity=1){const el=s.nodes[key];if(!el)return;el.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${r.toFixed(2)}) scale(${scale.toFixed(4)})`);el.setAttribute('opacity',clamp(opacity).toFixed(3));}
function tick(s,ms){if(s.root.dataset.videoHold==='true'){const q=((ms%s.duration)+s.duration)%s.duration/s.duration;ms=Math.min(q/.85,1)*.8*s.duration;}if(window.KouboSceneRenderers?.[s.kind]){window.KouboSceneRenderers[s.kind](s,ms);return;}const duration=s.duration,t=Math.floor((((ms%duration)+duration)%duration)/duration*10.5*12)/12,reset=ease(p(t,9,1.25));
 // The seeded paper edge/texture never changes; only paper poses are animated.
 const jig=(n)=>Math.sin(Math.floor(t*12)*1.8+n)*.32*(1-reset);
 if(s.kind==='unpack'){
  const open=ease(p(t,.55,1)),fan=ease(p(t,1.3,2.1))*(1-reset),drop=ease(p(t,4.4,.65))*(1-reset);
  pose(s,'folder-back',260,302,0);pose(s,'flap',260,269,-7*open*(1-reset),1,1);
  [-1,0,1].forEach((a,i)=>{pose(s,'sheet'+i,260+a*145*fan+jig(i),lerp(289,155+Math.abs(a)*21,fan),a*9*fan,1,1);});
  pose(s,'folder-front',260,329,0);pose(s,'seal',397,336,-13,lerp(1.6,1,drop),drop);
  pose(s,'arrow',260,414,0,1,p(t,3.6,.5)*(1-reset));
 }else if(s.kind==='transfer'){
  const approach=ease(p(t,.7,1.8)),enter=ease(p(t,3,1.3)),result=ease(p(t,5,.7))*(1-reset);
  const x=lerp(110,332,approach),y=lerp(161,238,approach)-Math.sin(approach*Math.PI)*52;
  pose(s,'workspace',294,263,0);pose(s,'guide',0,0,0,1,.65);
  pose(s,'upload',lerp(x,110,reset),lerp(y,161,reset),lerp(lerp(-11,4,approach),-11,reset),1-enter*.28*(1-reset),1-enter*(1-reset));
  pose(s,'cursor',lerp(151,368,approach)*(1-reset)+151*reset,lerp(227,294,approach)*(1-reset)+227*reset,0,1,(1-enter)*(1-reset)+reset);
  pose(s,'check',300,214,0,1,p(t,4.1,.4)*(1-reset));
  pose(s,'installed',294,328+(1-result)*18,-3,1,result);
 }else if(s.kind==='verify'){
  const a=ease(p(t,.6,1.3))*(1-reset),b=ease(p(t,2.7,1.2))*(1-reset),stamp=ease(p(t,6,.55))*(1-reset);
  pose(s,'task',lerp(260,151,a),lerp(225,184,a),-8*a,1,1);pose(s,'result',lerp(260,332,b),lerp(255,249,b),5*b,1,b);
  for(let i=0;i<3;i++)pose(s,'tick'+i,0,0,0,1,p(t,4.1+i*.55,.3)*(1-reset));
  pose(s,'stamp',360,372-(1-stamp)*28,-13,1+(1-stamp)*.5,stamp);
 }

 if(s.kind==='feedback'){
  const keep=1-reset,repair=ease(p(t,2.8,.6))*keep,fixed=ease(p(t,3.8,.5))*keep,passed=ease(p(t,5.8,.4))*keep,delivered=ease(p(t,6.6,.6))*keep;
  const failed=ease(p(t,1.6,.3))*(1-ease(p(t,4.8,.25)))*keep,retry=ease(p(t,4.9,.3))*(1-ease(p(t,5.8,.3)))*keep;
  pose(s,'feedback-input',260,65,0);pose(s,'feedback-check',260,220,0);
  pose(s,'input-empty',0,0,0,1,1-fixed);pose(s,'input-full',0,0,0,1,fixed);
  pose(s,'status-wait',0,0,0,1,1-clamp(failed+retry+passed));pose(s,'status-fail',0,0,0,1,failed);pose(s,'status-retry',0,0,0,1,retry);pose(s,'status-pass',0,0,0,1,passed);
  pose(s,'feedback-repair',115,394+12*(1-repair),-2,1,.28+.72*repair);
  pose(s,'feedback-deliver',405,394+12*(1-delivered),2,1,.28+.72*delivered);
  pose(s,'feedback-stamp',404,445-12*(1-delivered),-6,1,delivered);
  for(const [key,amount] of [['link-in',p(t,.4,.7)*keep],['link-fail',p(t,2,.7)*keep],['link-retry',p(t,4.2,.7)*keep],['link-pass',p(t,6.1,.5)*keep]]){
   const node=s.nodes[key];pose(s,key,0,0,0,1,amount>0?1:0);node?.querySelector('[data-line]')?.setAttribute('stroke-dashoffset',String(1-clamp(amount)));node?.querySelector('[data-arrow]')?.setAttribute('opacity',String(p(amount,.86,.14)));
  }
  s.root.dataset.phase=reset>.99?'input':delivered>.9?'delivered':passed>.9?'passed':retry>.5?'rechecking':fixed>.9?'repaired':repair>.1?'repairing':failed>.5?'missing':'input';
 }

 s.root.dataset.frame=String(Math.floor(t*12));
}
let reducedState=reduce.matches;
function refreshReduced(){if(reducedState!==reduce.matches){reducedState=reduce.matches;if(reducedState)for(const s of states.values())tick(s,s.duration*8/10.5);}}
function eligible(s){return s.playing&&s.visible&&!document.hidden&&!reduce.matches&&!s.manual;}
function loop(now){raf=0;refreshReduced();const dt=last?Math.min(now-last,100):0;last=now;let active=false;for(const s of states.values()){if(!s.root.isConnected){states.delete(s.root);continue;}if(eligible(s)){s.time+=dt;tick(s,s.time);active=true;}}if(active)raf=requestAnimationFrame(loop);else last=0;}
function start(){refreshReduced();if(!raf&&[...states.values()].some(eligible))raf=requestAnimationFrame(loop);}
const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{for(const e of entries){const s=states.get(e.target);if(s)s.visible=e.isIntersecting;}start();},{threshold:.05}):null;
function init(scope=document){scope.querySelectorAll('.isaac-lesson[data-isaac-lesson] [data-paper-scene]').forEach(root=>{if(states.has(root))return;const s={root,kind:root.dataset.kind,duration:Number(root.dataset.durationMs)||10500,time:0,playing:true,visible:!observer,manual:false,nodes:{}};root.querySelectorAll('[data-part]').forEach(el=>s.nodes[el.dataset.part]=el);states.set(root,s);root.dataset.ready='true';root.querySelectorAll('.paper-toggle').forEach(el=>el.remove());tick(s,reduce.matches?s.duration*8/10.5:0);observer?.observe(root);});start();}
const get=root=>typeof root==='string'?document.querySelector(root):root;
window.IsaacPaperMotion={ready:false,init,seek(root,timeMs){const s=states.get(get(root));if(!s)throw Error('Paper scene not initialized');s.manual=true;s.playing=false;s.time=Number(timeMs)||0;tick(s,s.time);},pause(root){const s=states.get(get(root));if(s){s.playing=false;}},play(root){const s=states.get(get(root));if(s){s.manual=false;s.playing=true;start();}},version:'1.2.0-koubo'};
document.addEventListener('visibilitychange',()=>{last=0;start();});reduce.addEventListener('change',()=>{refreshReduced();start();});
function boot(){init();window.IsaacPaperMotion.ready=true;}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
