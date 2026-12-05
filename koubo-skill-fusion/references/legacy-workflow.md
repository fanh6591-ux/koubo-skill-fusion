> 历史2.0参考：安装规则已由3.0覆盖。必须先setup完整16源；Anidoodle runtime路径是KSF_HOME/full16/runtime/anidoodle。当前原生接入范围见FULL16-REPORT.md。

> 2.0说明：本文保留旧工作流的参考内容。新装与五类真实效果执行以 `README.md`、`references/director-v2.md` 和 `SKILL.md` 为准；旧文里的批量安装/单一效果偏好不覆盖新版要求。

> 历史留档，不是当前执行入口。自动模式以 ../SKILL.md 与 autopilot.md 为准；旧文中强制确认、固定数量、时长不变等规则已被替代。

---
name: koubo-skill-fusion
description: 把一条真人口播视频做成"全程露脸 + 多种视频/图解 skill 按论点穿插 + 权威资料引用 + 章节串联"的 3:4 竖版知识视频。核心是开头的脚本策略：把口播拆成论点拍，按内容类型给每一拍配最合适的 skill（纸拼贴、急推截图、纸艺定格、笔顺手写、流程树、火柴人、手绘盈亏图、真实尺寸 3D、教学动画、3D 拆解、等轴测仪器、清单卡），决定它怎么打进口播，再统一合成。用户说"口播配动画/配 skill""用这些 skill 做我的口播""把口播做成对标 xx 视频那样""口播加图解、加资料卡、加 3D""一天拆解一个场景的视频怎么做""多个 skill 融合出片""做个脚本策略/分镜策略"时都应使用，即使用户没点名这个 skill。
---

# 口播多 skill 融合

一条口播 + 一堆视频/图解 skill → 一条全程露脸、每个论点都有恰当画面、引用权威资料、章节清楚的竖版知识视频。

这件事成败的关键在第 2 步"脚本策略"：什么内容配什么 skill、以什么方式进入口播。画面做得再好，配错论点就只是装饰。所以先出策略、让用户确认，再动手。

## 默认规则（用户没另说时）
- 比例 3:4，1080×1440，30 fps。
- 保存位置：成片直接放 `~/Movies/` 顶层，文件名用视频标题（例：`~/Movies/不要嫌弃国产模型-3x4.mp4`），不要埋进好几层文件夹；工程、镜头、截图这些中间文件放 `~/Movies/<标题>/` 一层即可。交付时报的是顶层成片路径。
- 全程露脸：作者人像常驻画面，skill 镜头只进中央展板，不整屏替换人。
- 全中文画面；口播原词和引用的外文原句可保留。
- 全部原创、紧扣口播：用 skill 的引擎和手法，不用它自带的样例、模板图、IP 角色。
- 免费优先：需要生图的由 Claude 用代码/SVG 画；付费 API、登录的环节跳过或借结构自己实现，并告诉用户。
- 每个数字可追溯：权威数字逐字核对出处；假设和示意在画面上写明。

## 流程

### 0. 安装与体检（新电脑第一次，或体检失败时）
本 skill 自带全部依赖的安装，不依赖电脑上已有的其他目录：
- `bash install.sh`：按 `engines.lock` 把 16 个开源引擎拉到 `~/.koubo-skill-fusion/engines` 并锁定到制作样片时的提交；装好 Remotion / Playwright / Anima 运行时和无头浏览器（浏览器放在 `~/.koubo-skill-fusion/browsers`，不放会被系统清掉的 `~/Library/Caches`）；把还没有的子 skill 接进 `~/.claude/skills`。约 1.5–2 GB，可重复执行。需要 git、node≥20、bun、ffmpeg、python3（缺了会提示 brew 命令）。
- `bash scripts/doctor.sh --smoke`：逐项体检，并把纸拼贴、Remotion、Anima、seecode、anatomy、逐帧截图、网页标黄截图各真跑一遍。全部通过再开工。
- 之后每个终端先 `source scripts/ksf_env.sh`（提供 `$KSF_CHROME`、`$ANIDOODLE_ENGINE`、`$SEECODE_JS`、`SC` 命令等）。
- 新视频：`bash scripts/new_project.sh "<标题>"` 在 `~/Movies/<标题>/` 建好 master、shots、anidoodle、sources，依赖都已接好。

### 1. 摸底与拉片
先判断输入属于哪种，后面整条流程都跟着它走：

| 输入 | 判断 | 人像 / 字幕 / 时间定位 |
|---|---|---|
| **Capwise 录屏工程**（首选） | 有 `~/Library/Application Support/so.cap.desktop/recordings/*.cap`，里面有 camera.mp4、display.mp4、project-config.json | 摄像头高清原片；Capwise 逐字字幕（真文字，关键词可标黄）；卡片按"口播原话"自动定位 |
| **烧好字幕的成片** | 只有一条导出的 mp4/mov | 从画中画裁人像；裁原片字幕条；靠逐秒字幕网格 + 停顿吸附定时间 |

- 读原片参数（时长、分辨率、HDR 与否、画中画位置），读用户给的对标视频（如果有）。
- Capwise：逐字字幕就在 `project-config.json` 的 `timeline.captionSegments`，直接读。
- 成片：`bash scripts/caption_sheet.sh <原片> <输出目录> [字幕区 crop]` 生成逐秒字幕网格，Read 看图得到"秒 → 原话"；`python3 -I scripts/snap_cuts.py <原片> 14 28 50 …` 把切点吸附到停顿上。
- 有对标视频：每 3 秒抽一帧拼网格，记下它的版式、露脸方式、证据形式、串联手段（写进 strategy.md 的"对标拆解"）。

### 2. 脚本策略（核心，先给用户确认）
读 `references/script-strategy.md`，按里面的方法：
1. 把口播拆成论点拍，每拍写一句"观众要带走什么"。
2. 给每拍定内容类型，按对照表选 skill（首选/备选 + 理由）。
3. 定进入方式（展板主镜头 / 资料卡浮层 / 配图卡 / 印章 / 章节卡 / 结尾放大）。
4. 规划外部证据：每章至少一处，放在最需要可信度的那一句。
5. 分 4–5 章，章名口语化，切点放在话题切换的停顿上。
6. 同一种 skill 尽量只用一次；一个 skill 只管一个论点。

产出 `<工作目录>/strategy.md`（模板在 script-strategy.md 第 8 节），把论点拍表直接贴给用户看，问一句是否按这个做。用户改了就改表，不要跳过这一步直接做画面——后面每一步都依赖它。

### 3. 收集权威资料与公开图片
按 `references/sources.md`：找一手来源 → 原页面逐字核对 → 真实截图（原句标黄）或引用卡 → Wikimedia 图（授权 + 署名）→ 写 `sources/来源清单.md`。

### 4. 逐拍制作 skill 镜头
对每一拍：
1. 从字幕网格把这一拍逐秒列出"秒 → 口播 → 画面"。
2. 读对应 skill 的 SKILL.md，再读 `references/skill-playbook.md` 里这个 skill 的条目（命令、坑、免费替代）。
3. 做出 1080×1440、时长精确等于该段的镜头，底部留 190 px。
4. 抽 4–6 帧看：元素是否互相遮挡、文字是否中文、是否在说到它时才出现。修完再渲整段。

可以并行的拍（互不依赖）可以同时在后台渲染；重的（machine 录制约 6 分钟/33 秒）尽早放后台。

### 5. 主合成（全程露脸 + 展板 + 串联）
`new_project.sh` 已把模板放进 `master/`，版式与字段见 `references/master-layout.md`。所有内容都写在 `src/spec.json` 里，代码不用改：
- **Capwise**：`python3 scripts/capwise_prep.py <工程.cap> <Capwise 导出.mp4> spec.src.json <工作目录>`。它按 Capwise 的剪辑重新对时摄像头和屏幕两条轨、取导出音轨、写 captions.json，并把 spec.src.json 里每个 `"phrase": "口播原话"` 解析成秒数（例子：`assets/master/spec.capwise.example.json`）。
- **成片**：手写 `src/spec.json`（秒数），`src/captions.json` 写 `{"captions":[]}`（例子：`assets/master/spec.burned.example.json`）。原片先转 H.264。
- 每个 skill 镜头写成一张 `video` 卡（at/until/file，可选 offset、cropBottom、w/h）；资料写成 quote / shot / photo 卡；过渡段用 stamp / doubts / chips。
- 素材放 `public/`，必须是真实文件（符号链接打包后会 404；APFS 用 `cp -c` 不占空间）。
- `npx remotion bundle src/index.tsx --out-dir build` → `npx remotion still build Main check/x.png --frame=N --browser-executable "$KSF_CHROME"` 抽帧 → `npx remotion render build Main out/<名>.mp4 --concurrency=8 --browser-executable "$KSF_CHROME"`。

### 6. 验收
- 时长与原片一致、音视频等长；`silencedetect` 找长静音，确认都是原片自己的停顿。
- 16 个以上时间点抽帧：人像始终可见，没有画面盖住人像和字幕，原片段落没有出现第二张脸或重复字幕。
- 有对标视频时：两边各取 6 个对应时刻做对照图，按 master-layout.md 的验收表逐项写"对标怎么做 / 我们怎么做 / 结论"，诚实写已知不足。
- 交付：先把成片复制到 `~/Movies/<标题>.mp4`（`cp -c`，不占空间），再报这个路径、对照图、验收表、来源清单；说明哪些环节跳过了（付费/登录/截不到的页面）、哪些数字是假设。

## 参考文件
- `references/script-strategy.md` — 拆拍、内容类型、skill 对照表、进入方式、策略表模板、完整实例（第 2 步必读）
- `references/skill-playbook.md` — 每个 skill 的命令、免费替代、踩过的坑（第 4 步按需读对应条目）
- `references/sources.md` — 权威资料与公开图片的核对和呈现（第 3 步）
- `references/master-layout.md` — 主合成版式参数、spec.json 字段、验收表模板（第 5–6 步）

## 脚本
- `install.sh` / `engines.lock` — 一键安装全部引擎和运行时（锁定版本）
- `scripts/doctor.sh` — 体检；`--smoke` 实跑每种引擎
- `scripts/ksf_env.sh` — 运行环境变量（每个终端先 source）
- `scripts/new_project.sh` — 新建一条口播的工作区
- `scripts/caption_sheet.sh` — 逐秒字幕网格
- `scripts/snap_cuts.py` — 切点吸附到停顿
- `scripts/quote_shot.mjs` — 权威网页原句标黄截图
- `scripts/commons_search.mjs` — Wikimedia 找图（带授权与作者）
- `scripts/step_capture.mjs` — 实时动画页面逐帧截图（配合 `window.__draw(t)`）
- `scripts/capwise_prep.py` — Capwise 工程 → 主合成素材 + spec.json（按口播原话定位）
- `scripts/zh_machine_example.py` — Machine 页面中文化的替换示例
- `assets/papercraft-kit.ts` — 纸片画法（撕边、纸纤维、软影、标签、抖动），纸艺/拼贴共用
- `assets/master/` — 主合成 Remotion 模板（读 src/spec.json，支持 capwise / burned 两种输入）
- `assets/examples/` — 预测性维护这条里各 skill 镜头的原创源码，可当起点改
- `assets/examples/guochan-moxing/` — 《不要嫌弃国产模型》完整实例：strategy.md、来源清单、spec.src.json、9 个镜头源码（anidoodle 纸拼贴/纸艺/木刻、Remotion 急推/火柴人/对比卡、Anima、anatomy、seecode）
