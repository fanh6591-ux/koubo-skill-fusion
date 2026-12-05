# 4.0新增集成来源

基于3.0.1完整包，16锁定commit与各自许可不变。本包不内置16仓库源、模型、浏览器、运行依赖或用户素材。新增unified.py/SeeCode适配/统一测试与原创示例为工作区原创。原生SeeCode布局、样式、水印在构建时从锁定缓存调用；Simon中文旁白调用其真实whiteboard-video/lib/tts-edge.py，edge-tts为单独安装的依赖。

html-motion/嵌入工作区原创isaac-html-motion0.2.0并在本包内改动：runtime1.2.0-koubo增加SeeCode插件入口和成片末态保持；export_frames保留SVG内部样式并重写克隆ID选择器。独立全局HTML Skill未被覆盖。详见该目录PROVENANCE.json与新的INTEGRITY.json。上游许可边界见下方原报告及capabilities。

# 来源与发布边界

基础来自网站已交付的koubo-skill-fusion1.0和经用户授权的工作区自动剪辑改进稿。本次合并了线上已修正的papercraft-kit.ts（括号及drop/at导出）、Tinycharts安装说明，并加入统一CLI、原创Python纸艺模板、测试与交付说明。

本包只提供工作流、自有辅助脚本/模板与示例。第三方引擎按engines.lock记录的原仓库另行取得，适用各自许可；版本条目不代表本次已验证其可用性、许可用途或输出效果。本包不附第三方软件授权或服务额度。

samples/paper-filter.mp4由本版脚本生成，仅含原创形状/纹理与通用文字，不包含客户视频、私人截图或个人音频。Pillow、FFmpeg、字体与浏览器未打包，安装后遵循各自条款。

## 2.0 additions (2026-11-24)

Original code: scripts/director.py, render_anidoodle.mjs, compose_director.py, delivery_check.py, install_visuals.py, assets/director/scene.ts and associated contract/mutation tests. These execute the existing upstream Anidoodle art core at commit prefix4ae27d2 through its buildPage/Playwright adapter; upstream code is fetched during setup, not silently replaced by a custom fake engine. The existing repaired papercraft-kit.ts is reused.

qiaomu-cut (MIT) informed the separate concepts of cognitive purpose and review invalidation; none of its branded media, voices, service credentials or pipeline code is copied. Source comparison is documented in the upstream audit. Original dependencies and samples retain their earlier provenance. New renderer templates do not claim identity with kid-papercraft, stickman-video-director or vox-director.
