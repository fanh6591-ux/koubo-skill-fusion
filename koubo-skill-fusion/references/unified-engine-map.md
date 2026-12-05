# 16技能在统一入口的用途与边界

本版保留原16完整来源，按内容逐项评估并积极使用。下表来自3.0.1源码审计；4.0新增SeeCode三类图解适配/原生布局、Simon Edge-TTS实际旁白、Anidoodle html注册。只有前两项本轮执行过，注册不等于渲染验收。原13视频/1静态/1HTML/1提示词证据继续见FULL16-REPORT。

| ID | 3.0.1 注册 entry / 原生工作方式 | HTML 与复用边界 |
|---|---|---|
| anidoodle | `scaffold/render/still`；`skills/anidoodle/engine/tools/*.mjs`；Canvas Film/Shot | **原生独立 HTML 可用**，额外 `build-page.mjs` 存在但尚未注册；资源可内嵌。需要作者编写 Film。 |
| remotion-skills | `main`；独立安装 Remotion CLI 4.0.519、React 19.2.8 | 仓库提供 Skill 指导，运行靠独立 npm runtime。Remotion 预览不等于文章章节 HTML。 |
| seecode | `main`；`skills/seecode/scripts/seecode.mjs` | **JSON→HTML 原生可用**；同 CLI 可另做媒体导出。 |
| anatomy | `capture/native`；`kit/iso-kit.mjs` + `scripts/capture.mjs` | **SVG/HTML 原生可用**；已验收静态 PNG。动画时间驱动需补，不可称已内置视频编译器。 |
| anima-edu | `main`；构建后 `bun dist/cli/index.js` | TypeScript Scene→媒体；CLI render 支持 mp4/webp/gif/sprite/png，preview 也属于媒体预览；没有已核实的文章 HTML 命令。 |
| machine | `inline/record/shot/native`；Three.js Lab/film | **原生可运行 HTML**；inline 只嵌 lab-kit，Three 仍需处理 CDN/本地化；film seek 不能直接假定任意倒放。 |
| teardown | `build/capture/native`；`sims/build.mjs`、`sims/capture.mjs` | **main.js→原生 HTML**，然后捕获；构建选项可能输出侧边资产，交付要一并保留。 |
| tinycharts | `new/make/export/gif`；Bun build 工具 | **HTML/PNG 原生已验证**；不以此替代 MP4 验收。使用范围另遵锁文件中的非商业许可说明。 |
| shotcraft | `render-demos/remotion`；workbench React/TSX 镜头 | 可复用真实组件与数学工具；没有已接好的文章 HTML 导出。 |
| talkcraft | `render-shots/remotion`；口播 Remotion 模板 | 同上；保留现有非商业/商业授权边界，不默认扩大使用范围。 |
| vox-director | `keyframes/clips/audio/assemble/extract_elements/native` | 本地 `native` 是 Pillow motion.Layer 动画；HTML 不是已验证输出。`audio` 为 provider 路线，非本地纯 TTS。 |
| kid-papercraft | `prompt`；`P/scripts/kid_prompt.py` | **提示词模块，无原生 renderer**。可指导原创 HTML 纸艺，但不能标成 Kid 原生渲染。 |
| stickman | `main/native`；autopilot + 本地适配器 | B1 原生预览曾实跑，要求实际 voice 音频；不能扩张成 B1–B6、最终审批或通用 HTML 已通过。 |
| sweety | `main/native`；handdraw_video.py；build/render/verify | 有本地渲染和额外语音脚本；3.0.1 native 适配器不生成旁白、不代替 finalize 审阅。内部网页渲染不等于交付 HTML 已适配。 |
| simon-skills | `main/native`；whiteboard `bin/wb` / Scene DSL | wb 后有真实 Excalidraw/Playwright 渲染。native 用现成 WAV 和时标；没有文章 HTML 合同适配。 |
| hypit | `main`；独立 Node 22.22.0 + pnpm 10.33.0，SVML/SVRUN | 包含 HTML/组件渲染流水线，可选模型 provider；没有据此核实任意教程 HTML 自动输出。保留自定义许可限制。 |

“用好 16 技能”可落实成全部可发现、逐任务评估并记明选择原因。不能为了凑满 16 次执行，把提示词模块称为 renderer，或把不适配 HTML 的视频链硬塞进网页输出。


新统一内容计划允许已有native-run回执的MP4片段接入视频；不同原生HTML仍需文章作用域、资源与时序适配，不以浏览器预览冒称通用章节能力。所有引擎原始许可保持，尤其Tinycharts/Talkcraft非商业与Hypit托管条件。
