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
