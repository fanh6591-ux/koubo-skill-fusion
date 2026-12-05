import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
const [source,out]=process.argv.slice(2);
if(!source||!out)throw new Error('usage: node build.mjs ANATOMY_SOURCE OUTPUT.html');
const k=await import(pathToFileURL(path.resolve(source,'kit/iso-kit.mjs')));
// Original conceptual structure, authored for this validation. Units are diagram units.
const W=600,H=410;const plan={x:-75,y:-52,w:150,d:104,r:6};
const P=k.fitProjection([...k.boxCorners(plan,0,130)],W,H,{pad:56,azimuth:42});
const layers=[{z:0,h:15,title:'01  输入资料',detail:'原文 · 音频 · 图片'},{z:50,h:15,title:'02  结构与证据',detail:'观点 · 因果 · 来源'},{z:100,h:15,title:'03  输出表达',detail:'口播 · 图解 · 镜头'}];
const body=[];
for(const layer of layers){
 body.push(k.solidSvg(k.slabOf(plan,layer.z,layer.h,P,8,1.5),{tone:layer.z===50?'hi':'mid',lit:layer.z===50}));
 body.push(k.lineSvg(k.planOutline(k.insetPlan(plan,7),layer.z+layer.h,P),{tone:'lo'}));
 body.push(k.faceTextSvg(k.topMatrix([-61,-28],layer.z+layer.h+.1,P,'x'),layer.title,{size:8,tone:'hi'}));
 body.push(k.faceTextSvg(k.topMatrix([-61,-10],layer.z+layer.h+.1,P,'x'),layer.detail,{size:5.8,tone:'mid'}));
}
for(const layer of layers){
 const [x,y]=k.iso([75,-52,layer.z+layer.h],P);
 body.push(`<path d="M${x+4},${y} L448,${y}" stroke="#8a8a8f" fill="none" stroke-width=".7"/><text x="456" y="${y+5}" fill="#3b3c42" font-size="13" font-family="Noto Sans CJK SC">${layer.title}</text>`);
}
const svg=k.figureSvg({width:W,height:H,label:'三层知识表达结构：输入资料、结构与证据、输出表达。抽象概念示意，非物理模型。',body});
const plate=k.plateHtml({fig:'FIG. 01',title:'从资料到表达',hint:'原生等轴测结构图',readout:'三层逻辑结构',keys:[{mark:'lit',label:'先组织结构，再表达内容'}],caption:'概念结构示意：高度和层间距离仅为排版，不代表数量、耗时或因果强度。',body:svg});
let html=k.pageHtml({title:'知识表达的三层结构',theme:'light',width:600,body:'<header><p>ANATOMY · 原生结构图</p><h1>把资料变成清楚的表达</h1></header>'+plate});
html=html.replace('<html lang="en">','<html lang="zh-CN">').replace('</head>','<style>body{font-family:"Noto Sans CJK SC",sans-serif}.iso-page{margin:28px auto;width:600px;max-width:calc(100% - 40px)}header p{font-size:12px;letter-spacing:.12em;color:#777}h1{font-size:27px;color:#25262a;margin:10px 0 24px}.iso-svg text{font-family:"Noto Sans CJK SC",sans-serif}.iso-plate-corner{font-family:"Noto Sans CJK SC",sans-serif!important}.iso-caption{font-size:12px;line-height:1.7}</style></head>');
writeFileSync(out,html);console.log(out);
