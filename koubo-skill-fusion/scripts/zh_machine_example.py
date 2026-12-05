import sys
p = sys.argv[1]; s = open(p).read()
R = [
 # kit UI
 ("<b>/machine</b>", "<b>产线模拟</b>"),
 ("(o.pills ?? ['three.js', 'Physics', 'Film'])", "(o.pills ?? ['三维建模', '物理求解', '成片'])"),
 ('<div class="lab-no">No. ${', '<div class="lab-no">编号 ${'),
 ("<summary>How it is computed</summary>", "<summary>怎么算的</summary>"),
 ("[['run', 'Pause', 'Space'], ['explode', 'Explode', 'E'], ['cut', 'Cut away', 'C'], ['xray', 'X-ray', 'X'], ['slow', 'Slow', 'S'], ['labels', 'Labels', 'L']]",
  "[['run', '暂停', 'Space'], ['explode', '拆开', 'E'], ['cut', '剖切', 'C'], ['xray', '透视', 'X'], ['slow', '慢放', 'S'], ['labels', '标注', 'L']]"),
 ("this.paused ? 'Run' : 'Pause'", "this.paused ? '运行' : '暂停'"),
 ("this._break.label ?? 'Break it'", "this._break.label ?? '制造故障'"),
 ("firstChild.textContent = 'Building · '", "firstChild.textContent = '组装中 · '"),
 ("textContent = `of ${fmt(N)} parts`", "textContent = `/ ${fmt(N)} 个零件`"),
 # this machine
 ("prompt: 'one 12 m section of a ~350 m assembly line, and the data its sensors send',", "prompt: '一段 12 米的装配线：全线约 350 米，上面的传感器一年送出多少数据？',"),
 ("no: 2, title: 'Assembly line', sub: 'one 12 m section of ~350 m',", "no: 2, title: '装配线', sub: '约 350 米中的一段 12 米', pills: ['三维建模', '物理求解', '成片'],"),
 ("label: z > 0 ? 'Side frame' : undefined", "label: z > 0 ? '侧梁' : undefined"),
 ("label: 'Rollers', at:", "label: '托辊', at:"),
 ("label: 'Drive motor', at:", "label: '驱动电机', at:"),
 ("label: 'Edge cabinet', at:", "label: '边缘控制柜', at:"),
 ("label: 'Sensor node', at:", "label: '传感器节点', at:"),
 ("value: () => `${fmt(sim.interval)} ms`", "value: () => `${fmt(sim.interval)} 毫秒`"),
 ("lab.hero({ label: 'Data per year, whole line', unit: 'TB', max: 1300, digits: 0 })", "lab.hero({ label: '全线每年数据量', unit: 'TB', max: 1300, digits: 0 })"),
 ("label: 'Sampling interval', min: 1, max: 10, value: 10, unit: 'ms', ends: ['every 1 ms', 'every 10 ms']", "label: '采样间隔', min: 1, max: 10, value: 10, unit: '毫秒', ends: ['每 1 毫秒', '每 10 毫秒']"),
 ("state: sim.interval < 2 ? 'every millisecond' : sim.interval > 9 ? 'every 10 ms' : 'changing the interval',", "state: sim.interval < 2 ? '每 1 毫秒一次' : sim.interval > 9 ? '每 10 毫秒一次' : '正在调整采样间隔',"),
 ("sub: `${fmt(c.channels)} channels · ${fmt(c.rate / 1e6, 1)} M samples/s · ${fmt(c.MBps, 1)} MB/s`,", "sub: `${fmt(c.channels)} 路信号 · 每秒 ${fmt(c.rate / 1e6, 1)} 百万次采样 · ${fmt(c.MBps, 1)} MB/秒`,"),
 ("lab.breakIt({ label: 'Sample every 1 ms',", "lab.breakIt({ label: '改成每毫秒采样',"),
 ("beat: ['01', 'One production line.', 'A 12 m section, built to size.']", "beat: ['01', '一条产线。', '按真实尺寸建模的其中 12 米。']"),
 ("beat: ['02', 'Three to four hundred metres.', 'About 30 sections like this one, end to end.']", "beat: ['02', '三四百米长。', '这样的一段，首尾相接大约 30 段。']"),
 ("beat: ['03', 'Over ten thousand sensors.', `${NODES} nodes on this section; about ${fmt(solve(10).channels)} channels on the whole line.`]", "beat: ['03', '上万个传感器。', `这一段 ${NODES} 个节点，全线约 ${fmt(solve(10).channels)} 路信号。`]"),
 ("beat: ['04', 'Every 1 ms, or every 10 ms.', 'The sampling interval sets the data rate.']", "beat: ['04', '每 1 毫秒，还是每 10 毫秒？', '采样间隔决定数据量。']"),
 ("beat: ['05', 'A year of it.', `About ${fmt(solve(1).TB / 1000, 1)} PB a year at 1 ms (4 bytes a sample, assumed).`]", "beat: ['05', '一年下来。', `每毫秒采样约 ${fmt(solve(1).TB / 1000, 1)} PB / 年（按每次采样 4 字节估算）。`]"),
 ("beat: ['06', 'What kind of data is it?', 'One node, one bearing, millions of numbers.']", "beat: ['06', '这是什么样的数据？', '一个节点、一个轴承，几百万个数字。']"),
]
for a, b in R:
    if a not in s: print('MISS', a[:60])
    s = s.replace(a, b)
# the explanation panel, in Chinese
i = s.index("lab.how(`One 12 m section"); j = s.index("])", i) + 2
s = s[:i] + """lab.how(`只建模了一段 12 米；真实产线约 ${LINE_M} 米，约 30 段。传感器节点按这一段数出来（${NODES} 个），再按长度换算到全线。两个假设：每个节点 ${CH_PER_NODE} 路信号，每次采样 ${BYTES} 字节，不压缩。皮带速度和纸箱间距是示意。`, [
  `信号路数 = ${NODES} 个 / ${L} 米 × ${CH_PER_NODE} 路 × ${LINE_M} 米`,
  '采样率 = 信号路数 × 1000 / 采样间隔(毫秒)   [次/秒]',
  `每年数据量 = 采样率 × ${BYTES} 字节 × 31,536,000 秒`,
])""" + s[j:]
open(p, 'w').write(s)
print('done')
