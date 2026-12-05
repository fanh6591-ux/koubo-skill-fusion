// L · 3:55.78–4:12.07 · 没有针对某台特殊机器做大量实验，成本太高；很多流水线本身就是非标定制的
// Original teardown: three drive units in identical grey housings on three shelves. The housings
// open together and show three different insides (two-stage gears / belt drive / worm drive), so
// a model learned on one cannot simply be reused on the next. render(t) is a pure function of t.
import * as THREE from 'three';
import {runSim} from 'teardown-kit/runtime.js';
import {createStage} from 'teardown-kit/stage3d.js';
import {clamp01, lerp, easeInOutCubic, easeOutCubic} from 'teardown-kit/util.js';

const DUR = 16.29;
const DEFAULTS = {duration: DUR, fps: 30, theme: 'light', accent: '#e8604c', hud: {enabled: false}, director: {enabled: false}};
const p = (t, a, b, e = easeInOutCubic) => e(clamp01((t - a) / (b - a)));

const M = {
  shell: new THREE.MeshStandardMaterial({color: 0x9aa1a8, metalness: 0.35, roughness: 0.55}),
  shellDark: new THREE.MeshStandardMaterial({color: 0x6f767d, metalness: 0.4, roughness: 0.5}),
  steel: new THREE.MeshStandardMaterial({color: 0xc9ccd0, metalness: 0.9, roughness: 0.3}),
  brass: new THREE.MeshStandardMaterial({color: 0xd2a64a, metalness: 0.9, roughness: 0.32}),
  motor: new THREE.MeshStandardMaterial({color: 0x2f6aa0, metalness: 0.2, roughness: 0.45}),
  rubber: new THREE.MeshStandardMaterial({color: 0x1d1d1f, metalness: 0, roughness: 0.85}),
  bearing: new THREE.MeshStandardMaterial({color: 0xe8604c, metalness: 0.3, roughness: 0.4}),
  shelf: new THREE.MeshStandardMaterial({color: 0xd9d4c8, metalness: 0, roughness: 0.9}),
};

const gear = (r, teeth, w, mat) => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 48), mat));
  const tooth = new THREE.BoxGeometry(r * 0.22, w, r * 0.16);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, m = new THREE.Mesh(tooth, mat);
    m.position.set(Math.cos(a) * r * 1.06, 0, Math.sin(a) * r * 1.06); m.rotation.y = -a; g.add(m);
  }
  g.rotation.x = Math.PI / 2; // axis along z (towards the camera)
  const holder = new THREE.Group(); holder.add(g); holder.userData.spin = g; return holder;
};
const bearing = (r = 0.05) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.38, 12, 32), M.bearing); return m; };
const motor = (len = 0.3, r = 0.09) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 32), M.motor); m.rotation.z = Math.PI / 2; return m; };

// one unit: identical housing, a different inside
function unit(kind) {
  const root = new THREE.Group(), inner = new THREE.Group(), spinners = [];
  root.add(inner);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.04), M.shellDark); back.position.z = -0.22; root.add(back);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.48), M.shellDark); base.position.y = -0.28; root.add(base);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.04), M.shell); front.position.z = 0.24; root.add(front);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.48), M.shell); lid.position.y = 0.28; root.add(lid);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.48), M.shell); sideL.position.x = -0.45; root.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 0.45; root.add(sideR);
  const shaft = (x0, x1, y) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, x1 - x0, 12), M.steel); s.rotation.z = Math.PI / 2; s.position.set((x0 + x1) / 2, y, 0); inner.add(s); };
  if (kind === 'A') { // one motor, two-stage gear reduction, two bearings
    const mo = motor(0.26); mo.position.set(-0.27, -0.1, 0); inner.add(mo);
    const g1 = gear(0.06, 12, 0.05, M.steel); g1.position.set(-0.08, -0.1, 0.06); inner.add(g1); spinners.push([g1, 3]);
    const g2 = gear(0.14, 26, 0.05, M.brass); g2.position.set(0.12, -0.04, 0.06); inner.add(g2); spinners.push([g2, -1.4]);
    const g3 = gear(0.07, 14, 0.05, M.steel); g3.position.set(0.12, -0.04, 0.12); inner.add(g3); spinners.push([g3, -1.4]);
    const g4 = gear(0.11, 22, 0.05, M.brass); g4.position.set(0.25, 0.12, 0.12); inner.add(g4); spinners.push([g4, 0.9]);
    for (const [x, y] of [[-0.12, -0.1], [0.32, 0.12]]) { const b = bearing(); b.position.set(x, y, -0.05); inner.add(b); }
  } else if (kind === 'B') { // motor stood upright, belt drive, one bearing
    const mo = motor(0.24); mo.rotation.z = 0; mo.position.set(-0.25, 0.0, 0); inner.add(mo);
    const pa = gear(0.05, 0, 0.06, M.steel); pa.position.set(-0.25, 0.16, 0.05); inner.add(pa); spinners.push([pa, 3]);
    const pb = gear(0.15, 0, 0.06, M.steel); pb.position.set(0.2, -0.05, 0.05); inner.add(pb); spinners.push([pb, -1]);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.012, 8, 64), M.rubber); belt.scale.set(1.15, 0.55, 1); belt.rotation.z = -0.42; belt.position.set(-0.02, 0.05, 0.05); inner.add(belt);
    const b = bearing(0.06); b.position.set(0.2, -0.05, -0.05); inner.add(b);
  } else { // two small motors, worm drive, three bearings
    for (const y of [-0.12, 0.12]) { const mo = motor(0.18, 0.06); mo.position.set(-0.3, y, 0); inner.add(mo); }
    shaft(-0.2, 0.05, 0.12);
    const worm = new THREE.Group();
    for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 20), M.steel); r.rotation.y = Math.PI / 2 + 0.25; r.position.x = -0.12 + i * 0.022; worm.add(r); }
    worm.position.y = 0.12; inner.add(worm); spinners.push([worm, 0, 'worm']);
    const wheel = gear(0.12, 30, 0.04, M.brass); wheel.position.set(-0.03, -0.02, 0.02); inner.add(wheel); spinners.push([wheel, -0.35]);
    for (const [x, y] of [[-0.18, 0.12], [0.05, 0.12], [0.22, -0.02]]) { const b = bearing(0.04); b.position.set(x, y, -0.06); inner.add(b); }
  }
  return {root, front, lid, sideR, spinners};
}

runSim(DEFAULTS, async ({cfg, canvas, hud, capture}) => {
  const st = createStage(canvas, hud, {bg: '#ecebe6', fov: 32, bloom: {strength: 0.12, radius: 0.3, threshold: 0.95}, capture});
  const {scene, camera} = st;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfb8a8, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 4); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(-3, 1, 2); scene.add(fill);

  const kinds = ['A', 'B', 'C'], ys = [0.55, -0.2, -0.95];
  const units = kinds.map((k, i) => {
    const u = unit(k); u.root.position.set(-0.25, ys[i], 0); scene.add(u.root);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.7), M.shelf); shelf.position.set(-0.25, ys[i] - 0.315, 0); scene.add(shelf);
    return u;
  });

  // overlay text (HTML, drawn by the page; positions fixed to the 3:4 frame)
  const app = document.getElementById('app');
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:"PingFang SC",sans-serif;color:#26231f';
  box.innerHTML = `
    <div id="t1" style="position:absolute;left:6%;top:4.5%;font-size:2.6vw;color:#8a8378;letter-spacing:.3em">看起来一样</div>
    <div id="t2" style="position:absolute;left:4.5%;top:7.5%;font-size:5.6vw;font-weight:800;background:rgba(236,235,230,.92);padding:.4vw 1.6vw;border-radius:1vw">打开：<span style="color:#e8604c">每台都不一样</span></div>
    ${kinds.map((k, i) => `<div class="lab" id="l${i}" style="position:absolute;left:66%;top:${[28, 51, 74][i]}%;font-size:3.4vw;font-weight:700;opacity:0">${k} 型<br><span style="font-size:2.4vw;font-weight:400;color:#6d675e">${['双级齿轮 · 2 轴承', '皮带传动 · 1 轴承', '蜗轮蜗杆 · 3 轴承'][i]}</span></div>`).join('')}
    <div id="t3" style="position:absolute;left:4.5%;top:14.2%;font-size:3.6vw;font-weight:700;opacity:0;background:rgba(236,235,230,.92);padding:.4vw 1.6vw;border-radius:1vw">每台单独做实验？<span style="color:#e8604c">成本太高</span></div>`;
  app.appendChild(box);
  const $ = (id) => box.querySelector('#' + id);

  const resize = () => { st.resize(); };
  return {
    resize,
    render(t) {
      // housings open together on "做大量的实验"
      const open = p(t, 4.0, 5.6);
      units.forEach((u, i) => {
        // front panel folds down flat in front of the base, lid tips back, right side lifts away
        u.front.rotation.x = open * 1.5;
        u.front.position.set(0, -0.28 + Math.cos(open * 1.5) * 0.28 - open * 0.02, 0.24 + Math.sin(open * 1.5) * 0.28);
        u.lid.rotation.x = -open * 1.1;
        u.lid.position.set(0, 0.28 + open * 0.16, -open * 0.26);
        u.sideR.position.set(0.45 + open * 0.6, open * 0.1, 0);
        u.sideR.visible = open < 0.6;
        const run = Math.max(0, t - 0.5);
        for (const [obj, rate, mode] of u.spinners) { if (mode === 'worm') obj.rotation.x = run * 6; else obj.userData.spin.rotation.y = run * rate; }
        u.root.rotation.y = -0.35 + Math.sin(t * 0.4 + i) * 0.04;
      });
      // camera: frontal on all three, then a slow pan down the shelves
      const pan = p(t, 11, DUR, easeInOutCubic);
      const ty = lerp(-0.12, -0.16, pan), tz = lerp(5.0, 4.92, pan);
      camera.position.set(0.05 + Math.sin(t * 0.2) * 0.05, ty + 0.25, tz);
      camera.lookAt(0.05, ty, 0);
      $('t1').style.opacity = String(1 - p(t, 4.0, 4.6));
      $('t2').style.opacity = String(p(t, 4.6, 5.4));
      for (let i = 0; i < 3; i++) $('l' + i).style.opacity = String(p(t, 6.0 + i * 0.4, 6.6 + i * 0.4));
      $('t3').style.opacity = String(p(t, 8.2, 8.8));
      st.render();
      return {};
    },
  };
});
