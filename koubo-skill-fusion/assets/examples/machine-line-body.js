const { THREE, Lab, MAT, GEO, clamp, lerp, approach, fmt } = window.LabKit

// ------------------------------------------------------------------ research (step 1)
// "一条流水线，三四百米长，上面的传感器上万个，每毫秒还是 10 毫秒传一次，一年的数据是什么量级"
// The real thing: a belt assembly line built from ~12 m conveyor sections (frame height 0.9 m,
// belt 1.0 m wide, rollers every 0.3 m, legs every 1.6 m, drive motor + gearbox at the head end,
// an edge cabinet collecting the signals). A 350 m line is ~30 such sections.
// Sensors: a node every 0.5 m on each side rail, one per leg, three on the drive; each node is
// assumed to carry 5 channels (vibration x/y, temperature, current, position) and each sample to be
// 4 bytes. These two numbers are assumptions and are stated in "How it is computed".
// Physics / numbers: channels = nodes per metre x 5 x 350 m; rate = channels x 1000 / interval;
// data per year = rate x 4 B x 31,536,000 s. The hero is data per year.

const L = 12, Y = 0.9, LINE_M = 350, CH_PER_NODE = 5, BYTES = 4, YEAR = 31536000
const lab = new Lab({
  prompt: 'one 12 m section of a ~350 m assembly line, and the data its sensors send',
  no: 2, title: 'Assembly line', sub: 'one 12 m section of ~350 m',
  size: 12,
  view: { az: 32, el: 22, dist: 0.62, target: [0, 0.55, 0], fov: 30 },
  cut: { a: [0, 0, 1], b: [0, 1, 0], center: [0, Y, 0], reach: 0.9 },
})

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const at = (g, x, y, z) => { g.translate(x, y, z); return g }
const frameBlue = MAT.paint({ color: [0.11, 0.27, 0.46] })

// ------------------------------------------------------------------ frame and legs
for (const z of [-0.58, 0.58]) lab.mesh(GEO.rbox(L, 0.12, 0.08), frameBlue, { name: 'Side rail', pos: [0, Y - 0.04, z], explode: [0, 0, z * 0.7], label: z > 0 ? 'Side frame' : undefined, at: [3.2, 0.06, 0] })
const legs = [], feet = []
for (let x = -5.6; x <= 5.61; x += 1.6) for (const z of [-0.55, 0.55]) { legs.push(at(GEO.rbox(0.08, Y - 0.1, 0.08), x, (Y - 0.1) / 2, z)); feet.push(at(GEO.rbox(0.2, 0.02, 0.2), x, 0.01, z)) }
lab.mesh(GEO.merge(legs), MAT.steelDark(), { name: 'Legs', explode: [0, -0.25, 0], count: legs.length })
lab.mesh(GEO.merge(feet), MAT.steel(), { name: 'Feet', explode: [0, -0.35, 0], count: feet.length })
const braces = []
for (let x = -5.6; x <= 5.61; x += 1.6) braces.push(at(GEO.rbox(0.05, 0.05, 1.1), x, 0.22, 0))
lab.mesh(GEO.merge(braces), MAT.steelDark(), { name: 'Cross braces', explode: [0, -0.3, 0], count: braces.length })

// ------------------------------------------------------------------ rollers (each spins) and belt
const rollers = new THREE.Group(), spinners = []
for (let x = -5.85; x <= 5.86; x += 0.3) {
  const pivot = new THREE.Object3D(); pivot.position.set(x, Y + 0.0, 0); pivot.rotation.x = Math.PI / 2
  const m = new THREE.Mesh(GEO.disc(0.045, 1.08), MAT.steel()); pivot.add(m); spinners.push(m); rollers.add(pivot)
}
lab.add(rollers, { name: 'Rollers', count: spinners.length, explode: [0, 0.25, 0], label: 'Rollers', at: [-2, 0.95, 0.5] })
lab.mesh(GEO.rbox(L, 0.012, 1.0, 0.004), MAT.rubber(), { name: 'Belt', pos: [0, Y + 0.052, 0], explode: [0, 0.55, 0] })

// ------------------------------------------------------------------ drive end and edge cabinet
lab.mesh(GEO.disc(0.17, 0.42), MAT.paint({ color: [0.16, 0.36, 0.6] }), { name: 'Drive motor', pos: [-6.25, Y - 0.08, 0.86], rot: [Math.PI / 2, 0, 0], explode: [0, 0, 0.6], label: 'Drive motor', at: [0, 0.2, 0] })
lab.mesh(GEO.rbox(0.32, 0.3, 0.26), MAT.castIron(), { name: 'Gearbox', pos: [-6.25, Y - 0.08, 0.52], explode: [0, 0, 0.35] })
lab.mesh(GEO.rbox(0.62, 1.6, 0.45), MAT.paint({ color: [0.78, 0.79, 0.8] }), { name: 'Edge cabinet', pos: [6.75, 0.8, -1.05], explode: [0.6, 0, 0], label: 'Edge cabinet', at: [0, 0.82, 0] })
const screen = lab.mesh(GEO.rbox(0.36, 0.22, 0.01), MAT.glow({ emissive: [0.2, 0.75, 1], emissiveIntensity: 2 }), { name: 'Screen', pos: [6.75, 1.25, -0.82], explode: [0.6, 0, 0] })
// cable tray overhead, with two posts
lab.mesh(GEO.rbox(L + 0.8, 0.05, 0.22), MAT.stainless(), { name: 'Cable tray', pos: [0.4, 2.05, -0.8], explode: [0, 0.6, 0] })
lab.mesh(GEO.merge([at(GEO.rbox(0.06, 1.2, 0.06), -4, 1.45, -0.8), at(GEO.rbox(0.06, 1.2, 0.06), 4, 1.45, -0.8)]), MAT.steelDark(), { name: 'Tray posts', explode: [0, 0.6, 0], count: 2 })

// ------------------------------------------------------------------ sensor nodes (bodies + LEDs that blink on each sample)
const nodePos = []
for (let x = -5.75; x <= 5.76; x += 0.5) for (const z of [-0.64, 0.64]) nodePos.push([x, Y + 0.03, z])
for (let x = -5.6; x <= 5.61; x += 1.6) nodePos.push([x, 0.45, 0.6])
nodePos.push([-6.25, Y + 0.1, 0.86], [-6.25, Y + 0.1, 0.52], [-6.0, Y - 0.08, 0.86])
const bodies = nodePos.map(([x, y, z]) => at(GEO.rbox(0.05, 0.035, 0.035), x, y, z))
lab.mesh(GEO.merge(bodies), MAT.anodised({ color: [0.85, 0.55, 0.1] }), { name: 'Sensor nodes', count: nodePos.length, explode: [0, 0.35, 0], label: 'Sensor node', at: [-4.75, Y + 0.05, 0.64], value: () => `${fmt(sim.interval)} ms` })
const ledMat = MAT.glow({ emissive: [0.3, 1, 0.55], emissiveIntensity: 3 })
lab.mesh(GEO.merge(nodePos.map(([x, y, z]) => at(GEO.disc(0.008, 0.006, 0.001, 12), x, y + 0.021, z))), ledMat, { name: 'Node LEDs', count: nodePos.length, explode: [0, 0.35, 0] })
const NODES = nodePos.length

// ------------------------------------------------------------------ cartons on the belt
const cartons = []
for (let i = 0; i < 7; i++) cartons.push(lab.mesh(GEO.rbox(0.45, 0.32, 0.42, 0.02), MAT.paint({ color: [0.72, 0.53, 0.33], clearcoat: 0, roughness: 0.8 }), { name: 'Carton', pos: [-5 + i * 1.7, Y + 0.22, 0], explode: [0, 0.9, 0] }))

// ------------------------------------------------------------------ data streaks: node -> tray -> cabinet
const picks = [0, 6, 13, 21, 30, 38, 45, NODES - 1]
const paths = picks.map((k) => { const [x, y, z] = nodePos[k]; return [[x, y, z], [x, 2.02, -0.8], [6.5, 2.02, -0.8], [6.75, 1.62, -0.9]] })
const data = lab.flow({ paths, count: 260, length: 0.05, color: () => [0.3, 0.85, 1], speed: 0.2 })

// ------------------------------------------------------------------ the solver
const sim = { interval: 10, rateShown: 0, t: 0, belt: 0 }
const solve = (intervalMs) => {
  const nodesPerM = NODES / L, channels = nodesPerM * CH_PER_NODE * LINE_M
  const rate = channels * 1000 / intervalMs                // samples per second, whole line
  const Bps = rate * BYTES, perYear = Bps * YEAR            // bytes
  return { channels, rate, MBps: Bps / 1e6, TB: perYear / 1e12 }
}
lab.hero({ label: 'Data per year, whole line', unit: 'TB', max: 1300, digits: 0 })
const slider = lab.slider({ id: 'interval', label: 'Sampling interval', min: 1, max: 10, value: 10, unit: 'ms', ends: ['every 1 ms', 'every 10 ms'] })
lab.how(`One 12 m section is modelled; the real line is about ${LINE_M} m, ~30 sections. Sensor nodes are counted on this section (${NODES}) and scaled to the whole line. Assumed: ${CH_PER_NODE} channels per node and ${BYTES} bytes per sample, no compression. Belt speed and carton spacing are illustrative.`, [
  `channels = ${NODES}/${L} m x ${CH_PER_NODE} x ${LINE_M} m`,
  'rate = channels x 1000 / interval_ms   [samples/s]',
  `data/year = rate x ${BYTES} B x 31,536,000 s`,
])
lab.onTick((dt) => {
  sim.t += dt
  sim.interval = approach(sim.interval, slider.value, 0.25, dt)
  const c = solve(sim.interval)
  sim.belt += dt * 0.6
  for (const m of spinners) m.rotation.y -= dt * 0.6 / 0.045
  cartons.forEach((m, i) => lab.place(m, -6 + ((sim.belt + i * 1.7) % L), Y + 0.22, 0))
  // LEDs pulse faster as the interval shrinks (shown slowed: real 1-10 ms flicker is invisible)
  const hz = 1.5 + (10 - sim.interval) * 0.6
  ledMat.emissiveIntensity = 1.5 + 3 * Math.max(0, Math.sin(sim.t * hz * Math.PI * 2))
  data.speed = 0.08 + 0.3 * (1 - (sim.interval - 1) / 9)
  data.opacity = 0.55 + 0.45 * lab.state.labels
  lab.setHero(c.TB, {
    state: sim.interval < 2 ? 'every millisecond' : sim.interval > 9 ? 'every 10 ms' : 'changing the interval',
    sub: `${fmt(c.channels)} channels · ${fmt(c.rate / 1e6, 1)} M samples/s · ${fmt(c.MBps, 1)} MB/s`,
  })
})
lab.breakIt({ label: 'Sample every 1 ms', run() { slider.value = 1 }, reset() { slider.value = 10 } })

// ------------------------------------------------------------------ the film, timed to the talk (33 s)
{
  const v = lab.view, K = (o) => ({ ...v, ...o })
  lab.film('main', {
    len: 33, get assemble() { return lab.ft < 0.3 ? null : [0.3, 4.2] },
    shots: [
      { t: 0, ...K({ az: 40, el: 24, dist: 0.5, target: [-1, 0.6, 0] }) },
      { t: 4.3, ...K({ az: 34, el: 20, dist: 0.6 }) },
      { t: 8.8, ...K({ az: 72, el: 9, dist: 0.62, target: [0, 0.8, 0] }) },
      { t: 12.8, ...K({ az: 26, el: 30, dist: 0.42, target: [-3.5, 0.9, 0.3] }) },
      { t: 19, ...K({ az: 18, el: 26, dist: 0.55, target: [1.5, 1.2, -0.3] }) },
      { t: 27.5, ...K({ az: 30, el: 22, dist: 0.5 }) },
      { t: 33, ...K({ az: 40, el: 16, dist: 0.09, target: [-4.75, Y + 0.05, 0.64] }) },
    ],
    events: [
      { t: 0, beat: ['01', 'One production line.', 'A 12 m section, built to size.'] },
      { t: 4.5, beat: ['02', 'Three to four hundred metres.', 'About 30 sections like this one, end to end.'] },
      { t: 9.0, beat: ['03', 'Over ten thousand sensors.', `${NODES} nodes on this section; about ${fmt(solve(10).channels)} channels on the whole line.`], set: { labels: 1 } },
      { t: 12.6, beat: ['04', 'Every 1 ms, or every 10 ms.', 'The sampling interval sets the data rate.'], cursor: { to: 'slider:interval:0.95', dur: 0.6 } },
      { t: 13.3, cursor: { to: 'slider:interval:0.02', dur: 1.6, drag: true }, slider: { id: 'interval', to: 1, dur: 1.6 } },
      { t: 16.6, cursor: { to: 'slider:interval:0.98', dur: 1.2, drag: true }, slider: { id: 'interval', to: 10, dur: 1.2 } },
      { t: 18.6, cursor: { to: 'slider:interval:0.02', dur: 1.2, drag: true }, slider: { id: 'interval', to: 1, dur: 1.2 } },
      { t: 20.0, cursor: { hide: true }, set: { labels: 0 }, beat: ['05', 'A year of it.', `About ${fmt(solve(1).TB / 1000, 1)} PB a year at 1 ms (4 bytes a sample, assumed).`] },
      { t: 28.0, beat: ['06', 'What kind of data is it?', 'One node, one bearing, millions of numbers.'] },
    ],
  })
}
lab.start()
