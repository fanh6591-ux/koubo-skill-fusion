// Original Koubo 2 scene adapters. Rendered by the pinned Anidoodle art core.
// Scene JSON carries words/cues; no user-specific copy belongs in this module.
import {Gfx, PENCIL, rng, type Ctx, type Env} from './core';
import type {Film} from './film';
import {piece, rect, setFrame, jig, at, drop, prog, outCubic} from './papercraft-kit';
import S from './scene.json';
const W=1000,H=900,FONT='"Noto Sans CJK SC","PingFang SC",sans-serif';
const INK='#202b32', PAPER='#efe8d8', RED='#c45139', GREEN='#53776a', BLUE='#315f94';
const p=(t:number,a:number,d=.5)=>Math.max(0,Math.min(1,(t-a)/d));
function text(c:Ctx,s:string,x:number,y:number,size=36,color=INK,align:CanvasTextAlign='left',weight=700){c.fillStyle=color;c.font=`${weight} ${size}px ${FONT}`;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);}
function path(c:Ctx,pts:number[][],color=INK,width=4,progress=1){if(progress<=0)return;c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.moveTo(pts[0][0],pts[0][1]);const n=(pts.length-1)*Math.min(1,progress);for(let i=1;i<=Math.floor(n);i++)c.lineTo(pts[i][0],pts[i][1]);const k=Math.floor(n);if(k<pts.length-1)c.lineTo(pts[k][0]+(pts[k+1][0]-pts[k][0])*(n-k),pts[k][1]+(pts[k+1][1]-pts[k][1])*(n-k));c.stroke();}
function circle(c:Ctx,x:number,y:number,r:number,color=INK,width=4){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.arc(x,y,r,0,Math.PI*2);c.stroke();}
function backdrop(c:Ctx,color:string,texture=false){c.fillStyle=color;c.fillRect(0,0,W,H);if(texture){const r=rng(888);for(let i=0;i<8500;i++){c.strokeStyle=i%2?'#b4a99530':'#ffffff50';c.lineWidth=.8;const x=r()*W,y=r()*H;c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*5+1,y+r()*2);c.stroke();}}}
function header(c:Ctx,color=INK){text(c,S.eyebrow,54,57,21,color);text(c,S.title,52,125,51,color);text(c,S.subtitle,54,190,25,color,'left',400);}
function footer(c:Ctx,color=INK){text(c,S.source_note,54,854,21,color,'left',400);}
function paper(g:Gfx,c:Ctx,t:number){
 backdrop(c,PAPER,true);header(c);const tick=Math.floor(t*15);const q=rng(72+tick),off=()=>[(q()-.5)*2,(q()-.5)*2];
 const words=S.labels; const cues=S.cues;
 // Each paper sheet retains its local grain and cut edge while it travels.
 for(let i=0;i<13;i++){
  const r=rng(710+i),x0=125+r()*210,y0=310+r()*220;
  const collect=outCubic(p(t,cues.collect+i*.055,.65));
  const reject=p(t,cues.reject+(i%3)*.35,1.4);
  const keep=i>=10;const out=outCubic(p(t,cues.keep+(i-10)*.12,.55));
  let x=x0+(500-x0)*collect,y=y0+(460-y0)*collect,rot=(r()-.5)*.35;
  if(!keep&&reject>0){x=500-300*reject;y=460+200*reject;rot-=reject*.7;}
  if(keep&&out>0){x=500+255*out;y=460+190*out+(i-11)*13;rot=out*.06;}
  const z=off();piece(g,{shape:rect(-45,-59,90,118),color:keep?'#c7d3b4':'#d6b999',seed:100+i,torn:2.8,lift:collect*(1-collect)*2+.3,fibre:1},{x:x+z[0],y:y+z[1],r:rot});
  c.save();c.translate(x,y);c.rotate(rot);for(let j=0;j<4;j++)path(c,[[-29,-30+j*16],[26,-30+j*16]],'#756a53',2);c.restore();
 }
 // A physical cut-paper sieve, with separate rim and mesh layers.
 piece(g,{shape:[[-146,-65],[146,-65],[93,58],[-93,58]],color:'#78968a',seed:410,torn:3.2,lift:.6},{x:500,y:480});
 piece(g,{shape:rect(-156,-17,312,34),color:'#bd8f5d',seed:420,torn:2.5,lift:.5},{x:500,y:417,r:-.012});
 for(let i=-3;i<=3;i++)path(c,[[500+i*32-9,445],[500+i*24+12,520]],'#d4dfc5',2);
 for(let y=451;y<522;y+=18)path(c,[[391+(y-451)*.33,y],[609-(y-451)*.33,y]],'#d4dfc5',2);
 if(t>=cues.collect)text(c,words.input,105,262,61);text(c,words.filter,500,367,32,INK,'center');
 if(t>=cues.reject){const e=outCubic(p(t,cues.reject));c.save();c.translate(188,716);c.rotate(-.08);piece(g,{shape:rect(-105,-30,210,60),color:'#d7a28e',seed:450,torn:3,lift:.1},{x:0,y:0});text(c,words.reject,0,0,28,INK,'center');path(c,[[-94,-25],[92,23]],RED,4,e);c.restore();}
 if(t>=cues.keep){const d=drop(t,cues.keep,50);piece(g,{shape:rect(-144,-51,288,102),color:'#b8c7a6',seed:460,torn:3.5,lift:d.lift},{x:756,y:741+d.dy,r:.035});text(c,words.output,756,741+d.dy,53,GREEN,'center');}
 text(c,words.rule,500,807,24,INK,'center',400);footer(c);
}
function flow(c:Ctx,t:number){
 backdrop(c,'#f8f6ef');header(c);c.strokeStyle='#b9c3bd35';c.lineWidth=1;for(let y=225;y<810;y+=28){c.beginPath();c.moveTo(45,y);c.lineTo(955,y);c.stroke();}
 const nodes=S.nodes as {text:string,detail:string,at:number}[];
 const pos=[[170,320],[500,320],[830,320],[830,650],[500,650],[170,650]];
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i],[x,y]=pos[i],e=p(t,n.at,.6);if(e<=0)continue;
  const pts=[[x-112,y-61],[x+104,y-65],[x+116,y+62],[x-108,y+64],[x-112,y-61]];
  path(c,pts,INK,3,e);if(e>.45){text(c,n.text,x,y-10,33,INK,'center');text(c,n.detail,x,y+33,20,GREEN,'center',400);}
  if(i){const [ax,ay]=pos[i-1],right=ay===y;let route:number[][];
   if(right){const sign=x>ax?1:-1;route=[[ax+120*sign,ay],[x-126*sign,y]];path(c,route,RED,4,p(t,n.at-.25,.55));path(c,[[x-143*sign,y-10],[x-126*sign,y],[x-143*sign,y+10]],RED,4,e);}
   else{route=[[ax,ay+70],[ax,y-80]];path(c,route,RED,4,e);path(c,[[x-10,y-97],[x,y-80],[x+10,y-97]],RED,4,e);}
  }
 }
 // Visible moving marker travels only along the already introduced process.
 const active=Math.max(0,nodes.findLastIndex(n=>t>=n.at));const [mx,my]=pos[active];
 if(t>=nodes[active].at){const a=(t-nodes[active].at)*2;path(c,[[mx-100,my+79],[mx-100+Math.min(200,a*35),my+79]],GREEN,5);}
 footer(c);
}
function person(c:Ctx,x:number,y:number,pose:string,t:number,scale=1){
 c.save();c.translate(x,y);c.scale(scale,scale);circle(c,0,-120,29,INK,6);
 const lean=pose==='write'?18:0;path(c,[[0,-88],[lean,0]],INK,7);
 const step=pose==='walk'?Math.sin(t*8)*30:0;
 path(c,[[lean,0],[-35+step,75],[-55+step,75]],INK,7);path(c,[[lean,0],[35-step,75],[55-step,75]],INK,7);
 if(pose==='write'){path(c,[[3,-64],[62,-32],[114,-50+Math.sin(t*13)*5]],INK,6);path(c,[[111,-67],[118,-31]],RED,5);path(c,[[0,-62],[20,-24],[65,-27]],INK,6);}
 else if(pose==='shrug'){path(c,[[0,-64],[-50,-40],[-79,-70]],INK,6);path(c,[[0,-64],[50,-40],[79,-70]],INK,6);}
 else {path(c,[[0,-64],[-46,-15-step*.4]],INK,6);path(c,[[0,-64],[46,-15+step*.4]],INK,6);}
 circle(c,-9,-123,1.8);circle(c,9,-123,1.8);path(c,[[-8,-108],[8,-108]],INK,2);c.restore();
}
function book(c:Ctx,x:number,y:number){c.save();c.translate(x,y);c.fillStyle='#d8bf91';c.fillRect(-58,-76,116,152);path(c,[[-58,76],[-58,-76],[58,-76],[58,76],[-58,76]],INK,4);path(c,[[-42,-76],[-42,76]],INK,3);text(c,S.labels.book,8,-3,29,INK,'center');c.restore();}
function character(c:Ctx,t:number){
 backdrop(c,'#faf7ef',true);header(c);const a=S.cues.book,b=S.cues.score,d=S.cues.practice;
 const walk=outCubic(p(t,d,1.2)),x=355+walk*170;path(c,[[70,690],[930,690]],INK,3);
 book(c,150,555);
 if(t>=a){path(c,[[210,495],[275,495]],GREEN,4,p(t,a));text(c,S.labels.receive,275,423,26,GREEN,'center');}
 if(t>=b){text(c,S.labels.score,770,350,112,RED,'center');path(c,[[662,419],[862,419]],RED,6,p(t,b,.4));text(c,S.labels.qualifier,760,466,26,INK,'center');text(c,'?',x+65,430,60,RED);}
 if(t>=d){const e=outCubic(p(t,d));path(c,[[625,620],[625,685],[845,685],[845,620],[625,620]],INK,4,e);c.fillStyle='#e1d9c3';c.fillRect(603,602,270,19);path(c,[[603,602],[873,602]],INK,4);
 c.save();c.translate(643,571);c.rotate(-.08);c.fillStyle='white';c.fillRect(-44,-24,96,48);for(let j=0;j<3;j++)path(c,[[-31,-12+j*12],[22+Math.sin(t*2+j)*7,-12+j*12]],BLUE,2,p(t,d+1.3+j*.3));c.restore();
 text(c,S.labels.practice,500,776,48,GREEN,'center');}
 person(c,x,615,t>=d+1.2?'write':t>=d?'walk':t>=b?'shrug':'stand',t,.95);
 footer(c);
}
function kinetic(c:Ctx,t:number){
 backdrop(c,'#162c38');header(c,'#f7f2e5');const it=S.items as {label:string,text:string,at:number}[];
 const colors=['#eccb7e','#98c9bd'];it.forEach((a,i)=>{const e=outCubic(p(t,a.at,.48));if(e<=0)return;const y=340+i*245;c.save();c.beginPath();c.rect(45,y-80,915,190*e);c.clip();text(c,a.label,58,y-42,30,colors[i%2]);text(c,a.text,55+(1-e)*80,y+40,82,'#f7f2e5');c.restore();path(c,[[55,y+115],[55+850*e,y+115]],colors[i%2],6);});footer(c,'#b9c8c6');
}
function blueprint(c:Ctx,t:number){
 backdrop(c,'#152f46');for(let x=0;x<W;x+=30)path(c,[[x,235],[x,815]],'#bad6e610',1);for(let y=235;y<815;y+=30)path(c,[[0,y],[W,y]],'#bad6e610',1);
 header(c,'#e9f0f2');const items=S.items as {label:string,text:string,at:number}[];
 items.forEach((it,i)=>{const e=outCubic(p(t,it.at,.7));if(e<=0)return;const y=673-i*99-(1-e)*70;
  c.fillStyle=['#4a7789','#528c91','#c0aa78','#b96f50'][i%4];c.beginPath();c.moveTo(150,y);c.lineTo(400,y-100);c.lineTo(580,y-20);c.lineTo(330,y+80);c.closePath();c.fill();
  c.fillStyle='#0d203680';c.beginPath();c.moveTo(150,y);c.lineTo(330,y+80);c.lineTo(330,y+99);c.lineTo(150,y+19);c.closePath();c.fill();
  path(c,[[150,y],[400,y-100],[580,y-20],[330,y+80],[150,y]],'#d0e5e9',2);
  path(c,[[580,y-20],[620,y-20],[647,y-45]],'#c0d5e0',2,e);
  text(c,it.label,661,y-52,36,'#f3eee0');text(c,it.text,661,y-9,22,'#acced6','left',400);
 });footer(c,'#b9d0db');
}
const draw=(c:Ctx,frame:number,env:Env)=>{setFrame(frame);const g=new Gfx(c,env,0,PENCIL);c.setTransform(env.scale,0,0,env.scale,0,0);const t=(S.family==='paper-cut'?Math.floor(frame/2)*2:frame)/30;
 if(S.family==='paper-cut')paper(g,c,t);else if(S.family==='ink-drawing')flow(c,t);else if(S.family==='character-action')character(c,t);else if(S.family==='kinetic-type')kinetic(c,t);else if(S.family==='spatial-layers')blueprint(c,t);else throw new Error('Unknown family');
};
export const scene:Film={meta:{title:S.title,W,H,fps:30,bpm:60,durationFrames:S.frames,...(S.family==='paper-cut'?{step:2}:{})},assets:{images:{}},shots:[{id:S.family,start:0,end:S.frames,draw}]};
