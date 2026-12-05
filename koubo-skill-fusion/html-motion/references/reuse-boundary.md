# 从 Koubo 3.0.1 复用到网页

本次实际读取过3.0.1的 `scripts/paper_scene.py`、`assets/papercraft-kit.ts`、`assets/director/scene.ts` 和 `scripts/render_anidoodle.mjs`，而非只凭Skill名称推断。

| 原实现 | 真实身份／依赖 | 融合后的处理 |
| --- | --- | --- |
| paper_scene.py | 原创 Pillow 栅格纸艺单模板；PIL/FFmpeg/中文字体 | 借鉴固定种子、局部纹理、纸芯/撕边/投影；不能直接运行在 DOM |
| papercraft-kit.ts | 原创纸艺辅助函数，引用 Anidoodle core/gallery | 借鉴纸片几何与姿态分离；不把有上游 import 的文件当作独立网页组件 |
| director/scene.ts | 实际 Anidoodle Canvas 场景，1000×900、30fps、部分 on-twos | 本次改为原创 SVG 灰阶纸张，字段与布局另建；不沿用彩色版式、来源页脚 |
| render_anidoodle.mjs | 调上游 buildPage/session.frame，逐帧 pipe 到 FFmpeg | 复用固定时间截图、散列、首中尾证据、重复定位与默认不覆盖的验收方式；本次实际调 IsaacPaperMotion.seek |

旧包五场景家族并不等于这个新包都已实现。本版提供 unpack/transfer/verify/feedback；当前DOM动作以约12次/秒更新，编码30fps并不意味着每帧都有新姿态。新包不标上游原生渲染，也不继承旧视频的验收结论。

3.0.1全16归档下载曾实测1,194,477,357字节，解包1,325,484,127字节，Git缓存2,394,003,623字节。数字是当时锁定版本的磁盘容量，不是本HTML包内存需求，也不是今后所有运行环境的实时占用。轻量入口复用现有安装，不重打这批源码。

## 输入与资产身份

输入材料由用户指定；实际理解记录私有保存。纸艺边缘、纤维、排版和运动是本次新建的 DOM/SVG 表达；不得把原视频画面/他人声音作为默认网页资产。是否授权单独使用原声必须根据当前任务上下文确定。不能把源包的安装完成等同于语义分析或视觉质量已验收。
