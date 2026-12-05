> 本包输出按SKILL.md与scene-manifest执行：使用scripts/build_html.py生成正文和纸艺资产。本版提供unpack/transfer/verify/feedback；extra_html属于旧视频Skill的扩展方法，本包不会执行manifest中的任意HTML。新场景先扩展schema/renderer并验收。

# 从视频信息到可用 HTML

## 提取与实际理解

视频处理机安装 FFmpeg（含ffprobe）；Python提取器无需额外第三方包。在Solid里批量解码、长视频或浏览器应使用独立较大机器；轻量元数据与小型工具测试可在主机完成。

先读全片元数据并按时间轴抽帧，再对每个讲解动作、弹窗、选择状态、动效起止补帧。以下输出全部是私有取材，不是待发布文章：

```bash
python3 scripts/extract_video.py /private/07.mp4 --output /private/07-overview --interval 12
python3 scripts/extract_video.py /private/07.mp4 --output /private/07-motion --start 30 --end 34 --interval 0.25 --width 0
python3 scripts/extract_video.py /private/07.mp4 --output /private/07-detail --at 31.2,31.8,32.4 --width 0
```

得到probe.json、带请求时间的JPEG帧、contact.html和evidence.json。`--at`为全片绝对秒数。超过300帧时拆分范围或显式增大间隔，不能静默跳过素材。工具默认不抽音频；`--audio`可输出私有16kHz单声道WAV，用于已选定的听取/转录流程，工具自身不做ASR。命令和seek规则依据FFmpeg官方文档 https://ffmpeg.org/ffmpeg.html 。

用图像查看工具实际看抽帧；快速动作需加密帧或播放对应片段。均匀抽帧只是索引，不能据此声称看懂每个动作。默认960px是总览，小字用`--width 0`原尺寸补看。evidence.json初始为not_reviewed，只有实际看过后才能记录观察。

有逐字稿：把讲解与画面逐段匹配；无时间码就按事件对齐，不伪造精确时间。无逐字稿：按工作区可用语音工具转录并核对关键术语；没有语音能力时保留待核对项，只处理画面能确定的部分，不把猜测当完整讲解。

填写 `templates/video-analysis.md`，至少提取：主题与学习目标、操作顺序、输入输出、界面对象与文字、状态变化、特效时序与属性、适用条件及作者判断。视频与文稿有冲突时记录差异并核实。新内容不是把逐字稿整段塞进模板，也不是把原视频嵌入页面。

## HTML 创作与新特效

先把信息组织为概述、步骤、原理、演示和练习，再写内容JSON。每视频对应独立篇目；所有关键动作都应有章节或演示对应，不将不同视频混成一篇。

- 用语义HTML组织标题、段落、步骤、列表、比较表、输入与结果；网站原生模板提供唯一H1和页面外壳。
- 交互对象用DOM/SVG表达，CSS做布局/过渡，JS维护状态。每个演示写出状态列表、触发动作、输入值和预期结果，再按effect-contract.md制作默认循环、无可见播放/暂停图标，减少动态时显示完整静态结果；不强加进度条、逐步与重置栏。
- 新视频出现新效果时新写相关`extra_html`与限域CSS/JS，不把07/12的安装步骤或预算值机械套用。工具渲染器负责组装HTML，不会自动创造任意特效。
- 在任务独立副本中扩展assets，按本篇root限定选择器，JS幂等初始化，不查询或修改网站外部导航、权限、账单和其他文章。扩展后记录具体能力并验证，再合并可复用组件。
- 全部呈现统一#080808背景、#f1f1f1文字、灰阶状态与原生字体；靠文字、线条、位置表达状态，不引入米色/品牌彩色CTA。
- 演示随正文展开、手机纵排。功能保留不是“照搬视频小窗”：只保留有教学意义的场景边界，内容随高度自然撑开。

新循环场景使用本包scripts/build_html.py；旧render_batch.py仅维护历史文章。公开输出为完整原生正文片段、受审CSS/JS、manifest；私有理解记录与截帧不得复制到公开目录。完成静态检查后，在真实原生文章里验证320/390/1440、所有步骤、长文字/最后状态/控件无遮挡、键盘和reduced-motion。发布用isaac-article-updates。

## 完成标准

必须同时有：原包已读与适配记录、视频实际观察与文稿对应、关键动作到HTML的映射、黑白原生HTML、可用演示、验证记录。只下载包、只抽帧或只生成网页，均不是整个流程完成。
