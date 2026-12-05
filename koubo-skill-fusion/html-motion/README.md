# isaac-html-motion

把文字或经过实际分析的视频整理为章节与纸艺场景，优先输出可阅读的 HTML，再从同一个 DOM/SVG 场景导出静音 MP4。提供拆包、上传检查、任务验证、修正重试四种模板；不是任意视频自动转动画工具。完整工作约定见 `SKILL.md`。

## 安装

把整个文件夹放入所用 AI 客户端的技能目录，读取 `SKILL.md`。仅用 HTML 预览不需要安装16仓库或浏览器依赖；校验需要 Python 3.11+。视频导出需 Node 20+、本地 Chromium、FFmpeg/ffprobe；浏览器与媒体处理在独立较大机器执行。

在Debian/Ubuntu若缺少venv，先安装系统包`python3-venv`。

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
npm ci --ignore-scripts --no-audit --no-fund
```

`playwright-core`只提供浏览器控制，**不会安装 Chromium**。设 `CHROMIUM_PATH=/usr/bin/chromium`，或每次用 `--chromium` 指定真实路径；FFmpeg/ffprobe须在PATH。中文显示依赖系统中文字体，安装 Noto CJK 或等价字体并实际看图确认。Python、Node、Chromium、FFmpeg、字体及 node_modules 不在分发包内。

## 从文字生成 HTML

先写清“这一章要讲什么、对象怎样改变、最后应该看到什么”，再按 `examples/story.public.json` 制作自己的 JSON。不要把任何话题套成安装教程。私有材料可写在 `source.private_evidence` 数组，公开投影会去掉它。

```bash
.venv/bin/python scripts/manifest.py examples/story.public.json --public \
  --public-out work/story.public.json --export-jobs work/export-jobs.json
.venv/bin/python scripts/build_html.py work/story.public.json --out work/html
```

输出 `work/html/index.html` 用于本地预览；`article.fragment.html` 供网站原生正文接入。公开 JSON 不放原视频名称、URL、音频或原帧；任何正文中误粘的来源信息仍需人工/代理审阅。`scripts/build_html.py` 是带校验、隐私投影与默认不覆盖的入口；内部 `runtime/render_scene.py` 只负责几何与组装，不单独承担这些门控。

- `article.sections[].scene_id` 对应场景唯一ID，全部场景都要映射。
- `kind` 为 `unpack` / `transfer` / `verify` / `feedback`。
- `labels` 是命名字段对象；支持字段见 schema。`sheets` 和 `checks` 若填写，恰好三项。缺少标签使用模板默认文案，必须检查是否匹配当前材料。
- `duration_ms` 是完整循环时长；示例 10500ms。自动循环，无进度条、播放/暂停图标或控制栏。
- 标题、段落与标签是纯文字，不能插入任意脚本；已审阅的本地 HTML 才能交给浏览器执行。

## 同一场景导出 MP4

```bash
node scripts/export_frames.mjs --html work/html/index.html \
  --selector '[data-paper-scene][data-scene-id="paper-unpack"]' \
  --out work/unpack.mp4 --fps 30 --chromium /usr/bin/chromium
```

也支持已启动的本地预览服务器：`--url http://127.0.0.1:PORT/index.html`。只接受 loopback HTTP，阻止跨来源请求和 WebSocket；不读取远程网站、会员 Cookie 或第三方播放器。`--html`自动开临时loopback服务器并在任务结束关闭，不需另建持久服务。

默认导出完整循环。原API节点保持连接在屏幕外，先以0→中间→0固定预绘制SVG投影，每次seek后，把该姿态的完整DOM快照放入临时导出stage，隔离SVG定义ID，清除旧姿态合成层/投影缓存，再执行严格像素复验；实际编码帧的0/中/末还会在捕获结束后重新定位比对。`--duration 10.5`单位是秒；只想截部分时显式填写。时间点为 `frame_index * 1000 / fps`，输出帧数 `ceil(duration*fps)`，不额外采集整周期终点；静止段仍可能出现相同画面；不能靠录屏等待墙上时钟推测时长。画幅默认720px宽、含16px留边，高度自适应到偶数；可设 `--width`，`--height`不足以容纳场景时拒绝裁切。

产物：

- `unpack.mp4`：静音 H.264/yuv420p。
- `unpack.mp4.receipt.json`：资源SHA、浏览器/编码器版本、每帧SHA、真实编码帧数、循环与重复定位检查结果。
- `unpack.mp4.evidence/`：五个关键时间点PNG。实际查看后才能说画面已审阅。

以上任一目标存在即拒绝，只有显式 `--overwrite` 才替换。渲染或检查失败会保留旧产物；所有候选先写入同目录临时区。回执证明这次环境中的固定时间输出与编码检查，不代表语义、完整播放或听音审核已经完成。

## 视频输入与原有口播流程

```bash
.venv/bin/python scripts/extract_video.py /private/input.mp4 \
  --output /private/input-evidence --interval 12
.venv/bin/python scripts/inspect_bundle.py /private/input-skill.zip \
  --output /private/input-skill.inventory.json
```

这两个工具分别抽证据、列包内文件，不会做 ASR 或内容理解。实际看图、核对讲解，填写 `templates/video-analysis.md` / `skill-understanding.md` 后再创建场景。短动作需补密集帧，图片看不清的内容要保留待核对项。私有证据目录不得塞进发布目录或交付的通用 Skill。

需要保留人物原声、打字幕、剪接节奏或调用更多引擎时，读取已安装 `koubo-skill-fusion/SKILL.md`，沿原完整包流程处理。此包只为它提供新的视觉素材与 HTML 出口，没有重打16仓库，也没有替代其依赖检查。是否可以公开原声取决于当前任务授权；HTML始终不默认携带源视频或音频。

## 文件与验收

`runtime/`为原创 DOM/SVG 和生成器；`scripts/manifest.py`与schema给两种出口共用场景；`scripts/export_frames.mjs`为固定时间导出器；`references/`和`templates/`规定取材、源理解与接入边界。`PROVENANCE.json`记录复用文件身份，`VALIDATION.md`记录本版实际验证范围。

```bash
.venv/bin/python -m unittest discover -s tests -v
node --check scripts/export_frames.mjs
```

浏览器真实输出证据单独保存在验收目录，分发包不含 node_modules、源视频、原声或私有证据。只向站点的原生正文与受审资产接入，保持现有文章ID/权限/标题/记录，不自行发布或改线上口播SKU。

## 反馈逻辑样例

`examples/feedback.story.json` 演示“提交 → 缺项 → 补充 → 再检查 → 通过后交付”。`feedback` 的箭头与状态必须同时说明原因、修正动作和验证标准；不能画一条绕过检查直接成功的捷径。可直接运行 `python scripts/build_html.py examples/feedback.story.json --out work/feedback`。复杂关系图使用正文下方全宽布局，手机自然缩放。此示例为原创文字，复用Koubo流程演示的分段引入和焦点推进方法，不含源视频。


```bash
.venv/bin/python scripts/build_html.py examples/feedback.story.json --out work/feedback
node scripts/export_frames.mjs --html work/feedback/index.html \
  --selector '[data-paper-scene][data-scene-id="paper-feedback"]' \
  --out work/feedback.mp4 --fps 15 --chromium /usr/bin/chromium
```

反馈示例为16秒完整循环；新循环默认没有可见控件。新runtime在运行帧和恢复入口重新检查减弱动态设置，避免浏览器漏发媒体查询change事件时停在信息不完整的中间态。
