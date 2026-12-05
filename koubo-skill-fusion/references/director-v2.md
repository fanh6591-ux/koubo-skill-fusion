> 历史2.0参考：安装规则已由3.0覆盖。必须先setup完整16源；Anidoodle runtime路径是KSF_HOME/full16/runtime/anidoodle。当前原生接入范围见FULL16-REPORT.md。

# 2.0 完整执行路径

## 运行环境

已经验证的环境：Debian13、Python3.13、Node20、FFmpeg7.1、Pillow11、Chromium、Noto Sans CJK。Mac路径有兼容配置，但本轮没有Mac端到端实测。

Linux依赖：`apt-get install python3 python3-pil ffmpeg git nodejs npm chromium fonts-noto-cjk`。macOS可用Homebrew安装Python/FFmpeg/Node/Git，再`python3 -m pip install -r requirements-paper.txt`，使用Chrome与PingFang。安装不等于功能通过，仍需跑实际样片。

`bash install.sh`只取Anidoodle pin4ae27d2并安装其锁定npm依赖。已有不同版本拒绝覆盖，用`--home /new/path`。`--download-browser`仅在没有系统浏览器时下载。`visual-runtime.json`记载实际引擎和浏览器路径。不会把第三方skill软链进用户目录，也不删除旧engine。

## 原片与剪辑

按`quickstart.md`运行analyze与apply；保留`analysis/transcript.json`、`silences.json`、`edit-plan.json`。`master/public/camera.mp4`、`audio.m4a`、`src/captions.json`、`timeline-map.json`为剪后工程。原转写有不确定词时先核对，不依据画面风格修改原话。2.0回归复用了此前经原片字幕校对的中文转写，未重新跑ASR。

`master/src/spec.json`至少需要：

```json
{"series":"系列","topic":"主题","input":{"mode":"raw","camera":{"w":812,"h":1080,"rect":[30,342,748,600]}}}
```

上例裁切来自回归原片，不是所有视频默认值。宿主必须抽帧确定人脸/字幕/广告条位置，填写自己的rect。FFmpeg compose仅支持raw、1080×1440/30fps；旧Remotion支持其他输入模式。

## 镜头合同

完整可执行例子见`examples/director-plan.json`。项目级`schema: koubo-director/2`、`fps:30`、`duration_frames`、`required_families`、`min_families`与`shots`必须存在。每镜头必须记录：

- `id`：小写字母开头的短ID；禁止路径分隔符。
- `purpose`/`source_quote`：解释目标与来自原片的台词。
- `focus`/`visible_change.before`/`.after`：主要视觉对象与真实状态变化；前后不能相同。
- `start_frame`/`end_frame`：剪后时间，末帧不含；相邻镜头可以相接，不得重叠或越界。
- `scene.family`/`frames`：实际可执行路线与时长，不能只写风格名称。`frames=end_frame-start_frame`。
- `title`/`subtitle`/`eyebrow`/`source_note`：供观众读的内容；不要加入内部实现术语。

场景时长1–60秒，画布1000×900，30fps。以下时间`at`/`cues`都是**镜头内相对秒数**，用原句的剪后时间减镜头起点，不能直接填全片秒数。

| family | 数据 | 真实实现 |
|---|---|---|
| paper-cut | cues.collect/reject/keep；labels.input/filter/reject/output/rule | 纸张汇集、筛除、保留；毛边与固定随机纹理，逐两帧动作 |
| ink-drawing | nodes，2–6项：text/detail/at | 节点轮廓与连接按进度逐笔绘制 |
| character-action | cues.book/score/practice；labels.book/score/qualifier/receive/practice | 固定角色接书语境、疑问、行走与写字 |
| kinetic-type | items，2项：label/text/at | 大字揭示、对比层次与下划线动作 |
| spatial-layers | items，2–4项：label/text/at | 等轴层片逐步展开与引导标注，二维图解 |

文字有长度限制；超过就改写成更短、且不改变原意的屏幕文案，不能靠无下限缩字通过。Renderer绝不自动猜模板以外的语义。如果模板不合适，使用自定义镜头并在能力表中记录真实工具；自定义片段暂走旧master的video接入口，不伪装成五类参数化模板。

## 执行、缓存与证据

`director render`生成每镜头MP4、5个代表帧、上游commit、确定性复测、逐帧变化数量与视频SHA256。上游代码保持原提交，项目通过linked overlay使用原创`scene.ts`和原包修复过的纸艺helper。

中断后，相同计划/源码/commit/视频hash的完成片段可复用。已存在但内容不同或未完成的MP4不会被自动覆盖；换一个输出目录或明确保留/移走失败产物后重试。浏览器实际版本可能影响像素，跨环境不宣称逐像素相同。

`visual-review.json`默认为pending。宿主查看每镜头至少3张实际帧后填`reviewer`、`verdict`、`observed_family`、`features`、`evidence`（仅帧文件名）与具体`notes`。纸艺至少核查texture/edges/shadows/action/on_twos；程序检查这些明确记录和文件绑定，不会自己推断画面好看。

`director gate`拒绝：关键路线缺失、风格数量不足、未审、素材被改、计划被改、重复镜头ID、越界重叠、纯静态输出、证据帧缺失、所要求的材质/动作特征缺失。15项专门的退化/篡改回归用例验证这些失败路径。

## 合成与成片复核

`compose`需要gate通过，输出FFmpeg合成的MP4及`.qa.json`。自动验证完整解码、3849等实际帧数、音视频时长与AAC解码PCM一致性，不把这些误称为真人听审。合成输出固定3:4，真人大画面与动画展板切换，动画期间下方保留真人，字幕在独立区域。

输出旁的`.work/`包含字幕ASS、标题图、FFmpeg滤镜和首中尾/每镜头进出边界抽帧。必须看这些成片帧检查人物、字幕与边界，记录final-visual-review.json后才能交付。`--draft`仅用于制作预览，QA明确draft=true，不能作为最终完成证明。

## 更高阶能力

原16来源仍可按任务扩展。接一个新引擎至少要具备：明确许可与依赖、锁定源码、最小真实样片、输入/输出适配、原声音轨策略、可读性与语义检查、失败记录。只读取README不升级为tested。

## 最后一道交付检查

制作输出不等于通过审片。宿主看完`.work/final-*.jpg`后写`final-visual-review.json`：视频`sha256`、`reviewer`、`verdict:pass`、`notes`，`checks`内`speaker_crop`/`subtitle_legibility`/`effect_boundaries`/`no_duplicate_subtitles`/`requested_effects_visible`均明确判定；`inspected_frames`列出每张`file`与实际文件`sha256`。不能自动把所有值设真。最后运行：

```bash
python3 koubo.py delivery-check --video project/final.mp4 \
  --review project/final-visual-review.json
```

它核对当前视频、技术QA与所有最终抽帧是否仍为被查看的文件，拒绝draft。此门验证审查记录与文件完整性，不能防止审核者撒谎；视觉判断必须真实执行。
