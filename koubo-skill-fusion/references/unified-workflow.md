# 统一内容计划与命令

## 环境与缓存

Python3.10+、Git、Node20+。生产CLI先验证完整16源，KSF_OFFLINE=1禁止缺源时补下载。源码在KSF_HOME/full16/sources，不在原快照中装依赖；旧引擎runtime保持各自目录。公共venv和playwright-core在full16/unified-runtime，ASR模型在models/whisper，新旧ASR均复用这个路径。source_ready不等于runtime_ready。

`unified setup --profile html|video|tts|asr|all`：html安装jsonschema；video安装固定playwright-core；tts安装edge-tts；asr安装faster-whisper与兼容av。all并集。Node/npm、FFmpeg、系统Chromium和中文字体由宿主安装到媒体机器。没有图形硬件时小并发/串行；不在小主机跑浏览器。参照宿主浏览器和网络规则使用合法可用浏览器。

所有示例中的PY指向`$KSF_HOME/full16/unified-runtime/venv/bin/python`。

## 输入与理解

```bash
"$PY" koubo.py unified init /absolute/input.txt --kind text --out /absolute/project
"$PY" koubo.py unified init /absolute/script.txt --kind script --target both --out /absolute/narration-project
"$PY" koubo.py unified init /absolute/video.mp4 --kind video --out /absolute/video-project
"$PY" koubo.py unified inspect /absolute/video-project --interval 5 --asr --model small
```

同一个输出目录不会覆盖。语义步骤由宿主读取文件/看图/核对讲解，不靠CLI猜测。视频证据保存在private/evidence，ASR只是待校对文本。标为reviewed之前实际查看至少开始/中间/结尾及短暂关键动作；观察绑定frame路径和SHA。有讲解时写speech-reviewed并绑定transcript_sha256；无声用no-audio，有音轨但无讲话用no-speech-reviewed。此处speech-reviewed表示讲解语义与转写已核对，成片听感审阅另记。

plan.json完整结构见examples/unified/*.plan.json，模板source_sha256留空待绑定；模板只适用于附带原创短文，不能套在任意新输入上把review照抄。运行`python3 examples/unified/prepare_example.py --kind text --out /absolute/example`可复制已知示例，仍保留pending让宿主实际读后审。

每个scene有id/kind/title/duration_ms（1000–120000）。每section有id/title/paragraphs/scene_id，恰好对应一scene。relationships写清前后场景为什么连接。story.source.private_evidence为私有证据引用，输出只保留source.kind。scene.labels采用纸艺命名字段；SeeCode使用native_spec（type/title/subtitle/lang/nodes/edges）。不要把来源路径、个人信息或内部证据写进本来就要公开的标签/正文/图解内容。

skills必须保留16项及选用/暂不用理由。native/method选中项须给出该锁定仓库内真实SKILL.md相对路径与SHA；HTML SeeCode必须native；Simon TTS必须选择whiteboard-video指南并native。

## HTML和视频共用

```bash
"$PY" koubo.py unified validate /absolute/project
"$PY" koubo.py unified build /absolute/project --target both --out /absolute/result --fps 15 --chromium /usr/bin/chromium --allow-network-tts
```

HTML包含独立index.html，以及可嵌文章的article.fragment.html、同目录motion.css/motion.js/public manifest。独立HTML资源全内嵌。文章只嵌fragment并按站点机制加载CSS/JS，保留单一文章标题与目录；不插iframe。默认自动循环，无播放/暂停/进度控件；支持减弱动态和后台/离屏节流。

旁白mode三选一：silent明确静音；provided每segment有scene_id/text/audio/sha256；simon-edge每segment有scene_id/text，可选voice/rate。segments顺序等于章节顺序。Simon调用其真正tts-edge.py，需要Microsoft在线语音服务；--allow-network-tts表示明确允许此项目文本外发，别把私人稿默认送云。当前原创公开示例已真跑中文Yunxi；网络或配额失败会中止。其它TTS可先生成实际音频走provided，不谎称已接好所有语音服务。

先测量真实音频，再把场景量化到整帧；生成场景前85%完成动作，后15%保持完整结果。网页独立循环，视频无需在最后一帧倒回。导出固定720×900，fps可调1–60；SRT是按场景时间排列的旁白段字幕，不是逐字对齐或已烧录字幕。需求超过这套画幅/场景时用相应原生引擎，再明确归一化。

## 接入其它原生技能

保留`engine guide/prepare/run`及原生输入。例：先按guide生成原生MP4，并用`engine run ... --receipt /absolute/native.json --output /absolute/clip.mp4`保存koubo-native-run/3回执。scene可加video_clip={file,sha256,native_receipt}，统一构建会验证片段散列、引擎pin与native选用记录；声画时长须先显式匹配，视频不能短于旁白。所有片段归一为请求fps/CFR和相同时间基；只在尾部补齐不到一帧，不裁声音、不拉伸原声。HTML仍用该scene的图解，不把MP4嵌进文章。保留原摄像头/原声的剪辑继续走analyze/apply/plan-video/compose。

Anidoodle新增注册html入口指向其原生build-page.mjs，供宿主按该工具帮助制作独立HTML；此次仅源码核对，没有把它宣称为已经完成文章作用域适配。其它HTML潜力和当前边界见unified-engine-map.md。

## 验收与交付

构建默认review pending。查看首中末、因果方向、手机字距、重要动作与接缝。生成视频检查完整解码、实际时长和旁白；有声音要真实听审后才可运行：

```bash
"$PY" koubo.py unified review PROJECT RESULT --notes '实际观察与修正记录' --audio-reviewed
```

静音/HTML省略--audio-reviewed。review会重新核对计划与公开文件散列。只分享public目录；private包含证据/语音/中间视频与回执，不随网页公开。没有听审就保留pending并在交付中准确说明，不把自动解码或ASR等同听审。历史FULL16-REPORT与validation/native-results是3.0基线，4.0没有重跑全部16引擎。
