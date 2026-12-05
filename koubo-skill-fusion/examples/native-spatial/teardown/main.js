import * as THREE from 'three';
import {runSim} from 'teardown-kit/runtime.js';
import {createStage} from 'teardown-kit/stage3d.js';
// Original model: one four-part exploded fastener. No upstream example geometry/assets.
await runSim({duration:4,fps:15,theme:'dark',director:{enabled:false},hud:{enabled:false,title:'螺栓连接',subtitle:'结构拆解'},stages:[{at:0,name:'整体',cmd:'',logs:[]},{at:1,name:'分解',cmd:'',logs:[]}]},({canvas,hud,capture})=>{
 const st=createStage(canvas,hud,{capture,pr:1,bg:'#111920',bloom:{strength:0,radius:0,threshold:1}});const {scene,camera}=st;
 scene.add(new THREE.HemisphereLight('#d7edff','#23313a',2.8));const key=new THREE.DirectionalLight('#ffffff',4);key.position.set(6,9,8);scene.add(key);
 const steel=new THREE.MeshStandardMaterial({color:'#aabac3',metalness:.72,roughness:.27});const orange=new THREE.MeshStandardMaterial({color:'#e47f35',metalness:.35,roughness:.35});
 const group=new THREE.Group();scene.add(group);
 const bolt=new THREE.Group();group.add(bolt);
 const head=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.25,6),steel);head.position.y=1.0;bolt.add(head);
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.20,.20,1.42,32),steel);shaft.position.y=.20;bolt.add(shaft);
 // Annular grooves illustrate thread position; no claim to manufacturable helical threading.
 for(let i=0;i<12;i++){let ring=new THREE.Mesh(new THREE.TorusGeometry(.205,.016,6,32),steel);ring.rotation.x=Math.PI/2;ring.position.y=-.43+i*.072;bolt.add(ring);}
 const pierced=(points,depth,hole)=>{const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const bore=new THREE.Path();bore.absarc(0,0,hole,0,Math.PI*2,true);shape.holes.push(bore);const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:32});geo.translate(0,0,-depth/2);geo.rotateX(-Math.PI/2);return geo;};
 const plate=new THREE.Mesh(pierced([[-1,-.725],[1,-.725],[1,.725],[-1,.725]],.22,.255),orange);plate.position.y=.48;group.add(plate);
 const washer=new THREE.Mesh(new THREE.TorusGeometry(.34,.085,12,48),steel);washer.rotation.x=Math.PI/2;group.add(washer);
 const nut=new THREE.Mesh(pierced(Array.from({length:6},(_,i)=>[.4*Math.cos(i*Math.PI/3),.4*Math.sin(i*Math.PI/3)]),.30,.215),steel);group.add(nut);
 const overlay=document.createElement('div');overlay.className='sample-overlay';overlay.innerHTML='<div class="eyebrow">TEARDOWN · 原生结构拆解</div><h1>一处连接，四个部件</h1><div class="step"></div><div class="legend"><i>01</i> 螺栓 <i>02</i> 板件 <i>03</i> 垫圈 <i>04</i> 螺母</div><footer>装配关系示意 · 未进行受力或紧固验证</footer>';document.getElementById('app').appendChild(overlay);
 const step=overlay.querySelector('.step');
 return {resize:st.resize,render(t){
  const p=Math.max(0,Math.min(1,(t-.5)/2));const e=p*p*(3-2*p);
  bolt.position.y=e*.55;plate.position.y=.48;washer.position.y=.20-e*.7;nut.position.y=-.07-e*1.4;
  group.rotation.y=.25+.16*Math.sin(t*.6);
  camera.position.set(4,3.1,6.7);camera.lookAt(0,-.1,0);
  step.textContent=e<.02?'01  先看整体连接':e<.99?'02  沿轴线逐层拆开':'03  看清部件的装配顺序';
  st.render();return {};
 }};
});
