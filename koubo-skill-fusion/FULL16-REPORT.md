# 16包完整接入、体积与口播加工验证

日期：2026-11-24。本报告记录3.0的执行证据；3.0.1新增积极使用全16项与完整安装引导，原生实现及实测范围沿用。范围：用户原19项去掉最后3项，保留以下16个完整仓库。结论：完整源码已下载、启动前检查已实现并实测，原生调用已逐项记录；没有将安装成功等同成片质量。

## 实测体积

- 官方GitHub锁定提交的tar.gz合计 **1,194,477,357字节（约1.19GB）**。
- 这些归档中的文件解压合计 **1,325,484,127字节（约1.33GB）**。
- 浅Git工作副本连同Git对象，初次16项实测约 **2.39GB**。不是全部历史提交。
- 最大项Stickman：下载约787.76MB，解压约837.39MB，约占总下载的66%。示例/展示素材占有显著体积。
- 源码大小不是运行内存。统一运行目录还包括依赖与隔离工作树，本次安装后约5.3GiB（含部分重复源码）；加源缓存约7.7GiB，不含系统浏览器、外部模型和用户视频。建议至少预留10GB空闲，做长视频再增加。
- 本次辅助机16GB内存；主原生顺序测试服务内存峰值约1.74GB，Hypit约1.17GB，Machine最终约588MB，Anatomy约260MB。是特定短样例测量，不是所有输入的最低内存保证；不会同时常驻16引擎。

所有数值均为本次实际下载/运行测量，非GitHub仓库页面估计。archive URL、40位pin、字节数、SHA256在source-sizes.json中。

## 16项清单与实跑范围

|序号|完整仓库|下载MB / 解压MB|当前实测|
|---|---|---:|---|
|1|[anidoodle](https://github.com/alexgreensh/anidoodle/tree/4ae27d2c281fcfd01bce87ab13dc5ad4df81a795)|42.51 / 54.45|原生Canvas scaffold + 本包scene适配：本次4秒/120帧对比动画；此前同pin有纸艺、白板、角色、排版、分层五类实跑。|
|2|[remotion-skills](https://github.com/remotion-dev/skills/tree/6f55706d1069e512430582ad86e4e57dc07afe1b)|0.28 / 0.92|完整技能规范 + 独立Remotion4.0.519，原创中文4秒/120帧；不把npm runtime等同skills代码。|
|3|[seecode](https://github.com/Aryanutkarsh/SeeCode/tree/9967db28e86e0e212d4ddf5a60f90fe62f3436c0)|18.90 / 25.86|原生JSON→HTML→MP4/PNG；8秒真实口播合成中插入5秒原生图解，修正项目字号。|
|4|[anatomy](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80)|14.24 / 27.65|原生iso-kit构建+capture：612×660 PNG。没有声称原生视频。|
|5|[anima-edu](https://github.com/RedWilly/Anima/tree/0fc377b5467114cbf65654a85f0b64d7ac96ec23)|0.49 / 1.35|原生Scene/Bun渲染125帧/4.1667秒中文几何样段；真实时长与名义动画时长不同，后续需探测。|
|6|[machine](https://github.com/AirsupHQ/machine-skill/tree/e0bd066ac5beaf48512935de2fc0f0e55636853a)|9.89 / 10.62|原生Lab/film/record：4秒/60帧480×640齿轮运动；Linux软件GPU隔离补丁。|
|7|[teardown](https://github.com/elvarofficial/teardown/tree/a91262ac1109051e014662d42ecb0b7bc1f113b1)|15.11 / 15.62|原生runSim/build/capture：4秒/60帧装配分解；0→2→0状态一致。|
|8|[tinycharts](https://github.com/tunglt1810/tinycharts/tree/d235714ffed06f1f09edccd527f725f901180371)|53.11 / 55.33|原生new/make及规则检查通过，生成可交互HTML与状态PNG；使用官方自行车流程模板，未验证视频或任意图表。|
|9|[shotcraft](https://github.com/Vincentwei1021/video-shotcraft/tree/075b548c2405a07b77129eb448b0b504fc60dea3)|48.32 / 54.66|原创Remotion工程实际import上游DigitRoll组件：4秒/120帧；没有声称上百种镜头全测。|
|10|[talkcraft](https://github.com/Vincentwei1021/video-talkcraft/tree/75e266f6a9f2bfd3387f836962cfcd48efde317f)|28.73 / 36.52|实际import上游title-demote-to-label并调用render_shots：6.3秒/189帧中文标题/列表。|
|11|[vox-director](https://github.com/Alisa0808/vox-director/tree/6a85a7c341610442a6a5b1885e6e0217ab82a11f)|31.15 / 31.46|原生motion.Layer.draw由原创JSON适配调用：4.64秒/116帧原声拼贴；AtlasCloud未测。|
|12|[kid-papercraft](https://github.com/kaomei/kid-papercraft/tree/cacaa13384bf627c1076e74c960b3dbbf30d9e5c)|43.35 / 43.43|实际读取完整SKILL并生成绑定hash的生日brief任务；没有renderer，未调用Gemini/Omni或生成视频。|
|13|[stickman](https://github.com/kaomei/stickman-video-director/tree/f59453689af24255aa5989151fc9ab83f4d6357c)|787.76 / 837.39|真实B1 preview渲染覆盖4.64秒/116帧原声样段；B2–B6/云路线未测，未伪造用户批准。|
|14|[sweety](https://github.com/threerocks/sweety-handdraw-video/tree/0d0187c93db8fab0cc772d39da6c4ab8d845646c)|57.31 / 68.07|真实production build/render/verify：5.60秒/140帧。保留review-required状态；原声低频处理和响度变更已披露。|
|15|[simon-skills](https://github.com/trustfuture/simon-skills/tree/cc2b45da836db0fa78b77357f96faafcaad19c16)|28.93 / 36.99|真实whiteboard-video DSL/rough.js/Playwright：4.64秒/116帧；只测白板子技能，没有测试所有Simon子技能或TTS。|
|16|[hypit](https://github.com/hypit-ai/hypit/tree/9a6f688c39829857d50dc596fa1218565585a9da)|14.40 / 25.17|真实check/build/get：本地HTML+FFmpeg输出8秒/240帧官方英文聊天样例；无云调用，中文字体和其它provider未验收。|

13项具有所列视频路径的渲染证据；另外3项分别是Anatomy静态图、Tinycharts交互HTML/PNG、Kid提示词任务。源码完整包含不等于每个仓库每个子功能都已实测。尤其Simon整个仓库的其它技能、Shotcraft全部镜头和云端生成路径不能概括为全验收。

## 强制先下载：已测试的行为

1. 冷缓存完整下载16项，核对官方origin/完整commit/跟踪文件/LFS指针，全部通过才建立完整catalog。
2. 离线完整缓存通过，无需重新下载。
3. 移走Kid后直接analyze：在读取视频前报FULL16 NOT READY；输出工程没有创建。
4. 修改/删除技能文件：拒绝；不会覆盖用户改动。恢复后重新通过。
5. 联网移走Kid再调用engine guide：自动补下载完整43MB仓库，校验通过后才派发到guide；没有只补一张SKILL.md。
6. 已有成片默认不覆盖。原生适配器用独立project目录；明确--overwrite仅用于自己的可重建样例。
7. 统一engine prepare再次安装全部7个空间/叙事适配及Kid，全部成功；并通过统一engine run再次实际渲染Vox、Anatomy、生成Kid指令任务。

## 如何加工单纯口播

当前128.3秒原片的合适路线是：

|原话内容|建议加工|不该做什么|
|---|---|---|
|B端信任 / C端吸引力|两列对照、关键词顺序出现，Shotcraft/Talkcraft/Remotion|每句话都加新风格|
|能力边界 / 定义需求|SeeCode或Simon逐步连关系|把抽象关系冒充统计因果|
|RAG / Loop / Tool Calling / Ontology|并列主题卡或Anatomy结构示意|凭空编出它们之间固定依赖|
|三万篇筛到三千篇|Anidoodle真实纸张收集/剔除/保留，可配实际数字动画|只在卡片背景贴纸纹就叫纸艺|
|告诉机器人需求，给出流程|Simon/Sweety白板或真实对话镜头|生成不存在的产品截图当证据|
|拿书不等于考650，还需要练|Stickman角色读书→落笔练习，音画对齐|只给角色站姿加字幕|
|知识 / 更新 / 带练 / 定制|Talkcraft章节与逐项说明，人物收尾|把所有16个效果硬塞进这一段|
|真实机械或产品结构题材（本条没有）|Machine/Teardown才适用|无缘无故加齿轮或爆炸图|

选型由宿主读完整视频和转写完成。代码要求全部16项理由、原句与时段对应、主视觉对象和before/after；但不冒称规则验证能代替语义理解。

## 原声短段整链路验证

本次从已有剪后母带14.2–22.2秒提取8秒，保留说话节奏。完整16前置检查→全16评估→SeeCode原生HTML/MP4→字号修正→真实五帧审图→归一化→人物/字幕/原声合成已跑通。

输出1080×1440、30fps、240帧，完整解码通过；解码音轨与该8秒剪后AAC母带PCM一致。截取阶段有AAC重新编码，因此不说与原压缩文件bit一致。最终7个边界/首中尾画面检查未见人物和字幕互遮或插图残留。未做真人听审；样片用于验证调用链，不替代对完整口播的审片。

叙事四样例另外声明：最终取98.44–103.08秒自然句尾；末尾房间噪声淡出，Sweety还有窄带除hum与上游响度处理。它们不声称PCM原样，详情见独立验证工程。

## 包内与首次安装后的内容

下载的Skill ZIP含原创接入代码、全部16源锁与来源、依赖安装方案、原生输入示例、内容选型与硬验收流程、测试与结果说明。首次运行自动下载完整上游，故ZIP无需膨胀到1.19GB。后3项不安装。

完整源缓存也已保存回当前工作区主机，后续任务可复用。准备依赖和生成媒体在辅助机完成，主机只负责保存文件。

tinycharts/talkcraft非商业、Hypit有托管条件，Remotion技能文档与运行时许可需分别看；所有下载保留许可证，不能因为全部装上就宣称全部可商用转售。原始受限源码与用户原声不打入通用可复用ZIP。

检查：测试统计见VALIDATION.md；原生证据、实际帧、日志及原声处理说明另存私有验证包。所有“通过”仅限明确范围，不代表观众主观评价。
