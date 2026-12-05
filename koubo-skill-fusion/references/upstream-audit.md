> 历史2.0参考：安装规则已由3.0覆盖。必须先setup完整16源；Anidoodle runtime路径是KSF_HOME/full16/runtime/anidoodle。当前原生接入范围见FULL16-REPORT.md。

> 本文为独立源码审计，安装/渲染为0仅指该审计分工。2.0主任务的Anidoodle真实渲染与真人回归另见../VALIDATION.md。证据源码仅留工作区研究目录，未随包再分发。

# 原16引擎上游审计

审计人 XBEcLU，2026-11-24；委托 n9Tnux。只读旧包及历史证据，仅在本 `upstream-audit/` 内写入报告和官方源码摘取文件。未安装上游、未调用付费模型、未渲染上游视频、未改主包或网站。源码审计与实际渲染验收是两个状态。

## 结论

原来的16个名称不是16个同形态的渲染器。应保留16个能力目录，但每项分别记录**实际执行后端、上游模板/方法、外部服务、许可、单次样片证据**。不要以克隆成功或 skill 软链接存在作为接通证据。

- kid-papercraft 是生日折纸影片的提示词模板，没有生成视频的程序。
- anidoodle、machine、teardown、Anima、SeeCode 有真实本地实现；需要场景代码/数据/素材，不等于任意语义输入即可出好片。
- stickman 的 A 路线依靠视频模型；同一锁定提交的 B 路线已有真实本地代码渲染，旧 playbook 的“免费=自画SVG火柴人”遗漏了此实现。
- vox 默认生成链依赖 Atlas Cloud，但同时存在真实本地拼贴代码；本地部分仍有强烈示例绑定，不是可直接喂任意 job 的通用适配器。
- Remotion skills 是指导层，运行时另装；shotcraft/talkcraft 是模板与工具套件；anatomy/tinycharts 是可执行视觉工具；sweety/Simon 是本地合成加外部素材/语音流程；hypit 已是实际编译执行框架，原包仅借用其分析方法。

完整16行、源码链接、完整commit、输入/依赖/限制见 [ENGINE-MATRIX.md](upstream/ENGINE-MATRIX.md) 和 [engine-matrix.json](upstream/engine-matrix.json)。五项重点的精确命令及适配边界见 [ADAPTERS.md](upstream/ADAPTERS.md)。

## 许可会直接影响默认安装与商业交付

这不是对用户业务的法律判断，而是锁定版本许可证的工程分流：

| 项目 | 锁定源码结论 | 接入建议 |
|---|---|---|
| tinycharts | [PolyForm Noncommercial](https://github.com/tunglt1810/tinycharts/blob/d235714ffed06f1f09edccd527f725f901180371/LICENSE) | 保留能力说明及可选适配；未经商业授权核对，不进入售卖包默认下载/执行链。原创图表可独立实现，但不可标为该上游跑通。 |
| talkcraft | [PolyForm Noncommercial，并明示商业用途须事先授权](https://github.com/Vincentwei1021/video-talkcraft/blob/75e266f6a9f2bfd3387f836962cfcd48efde317f/LICENSE) | 同上；用户拥有成片不等于工具许可允许任意商业执行/再分发。 |
| hypit | [修改Apache条款](https://github.com/hypit-ai/hypit/blob/9a6f688c39829857d50dc596fa1218565585a9da/LICENSE)：第三方托管/SaaS、商业再分发、CLI/报告品牌条款 | 自用/为客户制作作品与售卖软件包/多租户托管是不同用法；不要把它标成标准Apache-2.0。 |
| Remotion runtime | [原安装4.0.519许可](https://github.com/remotion-dev/remotion/blob/v4.0.519/LICENSE.md)为免费资格/公司许可双层；skills快照本身未发现LICENSE文件 | 分别记录skills和实际npm版本；不能从skills名字推断MIT或永久免费。新版本重新核对官方许可。 |
| anidoodle / shotcraft | Apache-2.0；anidoodle另有NOTICE | 携带源码时保存对应声明/NOTICE；附带字体/音频另核。 |
| 其余矩阵中标MIT项目 | 根源码有MIT文本 | 根许可不能替代第三方素材、字体、音乐、IP角色和所接模型服务条款。 |

许可证原文与源码均在 `sources/<name>/`。这里的审计副本用于研究，不是供商业发行的vendor目录。不要整个打包进2.0。

## 必须修正的旧知识

1. `install.sh` 的标题“一键装全部开源引擎”过于宽泛。克隆16仓库只保证源码到位；只对部分目录安装依赖，也不代表 skill 中每种API/CLI已可运行。建议默认仅装已验收且适用许可的基础后端，其余逐项doctor、按需安装。
2. `references/skill-playbook.md` 把 vox 写为每步付费、stickman 免费路线写成独立SVG替代：与锁定版本完整源码不符。需区分上游局部免费执行与默认完整外部生成链。
3. kid 的30秒生日结构不是普适口播时长合同。保留纸质触感/定格等可见目标，按原声分段长度编排；不要为了模板改原声速度。
4. machine `window.__film.seek(t)` 在锁定源码只前向步进。顺序录制可行；反向随机抽帧不能复用已前进的页面，须重载/重置或独立页。不要以一次顺序录制证明随机帧确定性。
5. vox `motion.py` 的CLI注释列了W/H/fps/seconds，但 `__main__` 只读取project参数；本地角色名/坐标及 `mg_scrapbook.py` 的片尾文案、5卡布局仍写死。应先参数化和校验，不可把命令启动算任意场景接通。
6. 旧包主合成/真实中文视频已有证据，但最初失败片里“8段图解”不是“8种视觉手法”，纸艺从未被接入。不能把它归因为上游失败或算力不足。
7. 纸艺helper五处括号缺陷存在于早期workspace autopilot稿；线上1.0和1.1的修复已经存在。不能继续宣称线上包仍破语法。

## 历史目标与补充链接核对

通过授权workspace API审阅XBEcLU归档runs1–14（`run-headers.json` 的游标已为null），逐条检查普通用户消息；未读取/披露私密思考。

- run2：用户要“只上传口播视频，自动识别/分析怎么剪，不同地方用不同特效”。
- run4：授权真实中文原片自动出成片。
- run5：明确指出纸质动画等期待没有实现，要求复盘skill与执行问题。
- run6后：本对话为代理协作；QEkNjh转述网站SKU能力清单，共19个标签，包含原16及额外 ChatCut、Capwise、QiaomuDesign。
- **本对话可得归档中没有后来由用户直接发送的GitHub开源链接。** 所以不能杜撰“用户当时指定的是某个Qiaomu仓库”。当前发现的补充官方仓库是审计发现，身份标为candidate，非历史指令。

已找到的补充候选及边界见 [SUPPLEMENTAL.md](upstream/SUPPLEMENTAL.md)。qiaomu-cut-skill 是本次n9Tnux明确补充的对照项，已核对真实认知合同和证据代码。

旧包 playbook 中“用户叫停过Capwise/Qiaomu”是包内作者历史描述，不能当成本工作区用户的当前指令。维持原片自动处理目标，外部登录/上传/费用仍由真实当前授权决定。

## 已跑证据与本次没跑

| 证据 | 能证明 | 不能证明 |
|---|---|---|
| `XBEcLU-koubo/.../VALIDATION.md`及validation/ | 当时15项时序测试、FFmpeg剪切、英文合成ASR、Remotion4.0.519短片真实执行 | 16引擎安装或纸艺达标 |
| `XBEcLU-real-koubo/delivery/qa.md`、最终MP4、音轨报告 | 真人原片128.3s合成、字幕/帧/音轨检查 | 用户满意或不同画风验收；该版本被用户明确质疑 |
| `website-QEkNjh/overhaul/XBEcLU/runtime-checks.json`、`remote-verification.json` | 1.1原创Pillow纸艺12s样片、21测试、修复helper语法检查 | kid/anidoodle真实render；helper编译使用外部imports不等于全引擎运行 |
| 本审计 `source-verification.json` | 16pin完整解析、源码入口/skill链接路径存在、下载文件SHA一致、Python源码可解析 | npm安装、实际帧效果、声音、第三方服务可用性 |
| n9Tnux正在进行的2.0实测 | 由其新回执和本次独立视觉审查另行记录 | 不能从其进度消息自动填本审计“通过” |

后续视觉审查要检查**最终合成里的**纸艺/逐笔/人物动作/动字/等轴层，不仅检查孤立插入片；针对每种效果绑定视频SHA、首中尾及动作关键帧、实际观看结论。声音若没有实际听审，记录not_done。

## 接入建议

先用已实际验证的anidoodle/Remotion/本包纸艺实现满足用户原片，保留上游能力身份与16项索引，别以换16个执行器来凑视觉差异。自制纸艺使用anidoodle后端时，身份应为 `backend=anidoodle@4ae27d2, template=koubo-original-paper, inspiration=kid-papercraft`；绝不能写 `kid-papercraft-render-verified`。

建议可机读回执最低字段见 [effect-contract.example.json](upstream/effect-contract.example.json)；它是**本审计提出的接入格式**，不是任何上游原生schema。重点是把视觉失败设为阻断交付：选中纸艺且缺纸纹/边缘/投影/定格动作时仍未完成；效果标签、像素变化、成功编码均不能自动把它变成通过。
