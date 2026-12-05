// Native SeeCode layout and styles, wrapped for a control-free article.
// Original Koubo adapter; this does not run SeeCode's standalone viewer.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,file,id,out]=process.argv.slice(2);
if(!/^[a-z][a-z0-9-]*$/.test(id||''))throw Error('Invalid scene ID');
const base=path.join(source,'skills/seecode/scripts/lib');
const {renderSpec}=await import(pathToFileURL(path.join(base,'render.mjs')));
const {DIAGRAM_CSS,skinCss}=await import(pathToFileURL(path.join(base,'tokens.mjs')));
const {scopeCss}=await import(pathToFileURL(path.join(base,'scope.mjs')));
const {watermarkSvg,MARK}=await import(pathToFileURL(path.join(base,'mark.mjs')));
const input=JSON.parse(fs.readFileSync(file,'utf8'));
// No file data, source evidence, remote fonts or arbitrary assets in the public adapter.
const allowed=new Set(['type','title','subtitle','nodes','edges','lang']);
for(const k of Object.keys(input))if(!allowed.has(k))throw Error('Unsupported public SeeCode property '+k);
if(!['flowchart','architecture','state'].includes(input.type))throw Error('This adapter supports flowchart/architecture/state only');
if(!Array.isArray(input.nodes)||input.nodes.length>9||!Array.isArray(input.edges)||input.edges.length>12)throw Error('Use <=9 nodes and <=12 edges');
const spec={...input,motion:'none',fonts:'system',watermark:true};
const r=renderSpec(spec,{specPath:file});
const problems=r.problems||r.result?.problems||[];
if(!r.ok||problems.some(p=>p.code.startsWith('E_')))throw Error(JSON.stringify(problems));
let body=r.result.body;
if(/<(script|image|foreignObject|iframe|use)\b|\son[a-z]+=|https?:\/\//i.test(body))throw Error('Unsupported SVG output; inspect native result privately');
body=body.replace(/\s(?:tabindex|role|aria-label)="[^"]*"/g,'');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid='ksf-'+id;const [x,y,w,h]=r.result.viewBox;const vh=h+MARK.strip;
const css=scopeCss(skinCss({skin:'dark',brand:{accent:'#eeeeee',link:'#dddddd'}})+DIAGRAM_CSS+'.sc-mark{filter:grayscale(1)}.n-label{font-size:20px}.e-label{font-size:16px;paint-order:stroke;stroke:var(--sc-paper);stroke-width:4px;stroke-linejoin:round}',uid);
const svg=`<svg id="${uid}" class="sc-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${vh}" role="img" aria-labelledby="${uid}-title ${uid}-desc"><title id="${uid}-title">${esc(spec.title||'图解')}</title><desc id="${uid}-desc">${esc(spec.subtitle||'按逻辑顺序逐步呈现')}</desc><style>${css}</style><rect class="sc-bg" x="${x}" y="${y}" width="${w}" height="${vh}"/>${body}${watermarkSvg([x,y,w,vh],uid)}</svg>`;
fs.writeFileSync(out,JSON.stringify({svg,steps:r.result.steps,problems,renderer:'seecode-native-layout+koubo-loop-adapter'}));
