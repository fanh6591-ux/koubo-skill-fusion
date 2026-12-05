> 主包命令使用 adapters/spatial/ 下适配器，样例位于 examples/native-spatial/。原文中的 artifacts/evidence 是独立验证工程。

# Machine / Teardown / Anatomy 原生接入

此目录只含本次编写的适配器、原创样例、运行日志和证据。完整上游源码与依赖保留在独立运行目录，**不复制到可分发 Skill 主包**。

| 项目 | 锁定 commit | 实际调用 |
|---|---|---|
| Machine | `e0bd066ac5beaf48512935de2fc0f0e55636853a` | 自编页面直接调用 `kit/lab-kit.js` 的 `Lab`、`GEO.gear`、`MAT`、`onTick`、`film`；原生 `scripts/record.mjs` 录制 |
| Teardown | `a91262ac1109051e014662d42ecb0b7bc1f113b1` | 自编模型调用 `runSim`、`createStage`；原生 `sims/build.mjs` 打包，`sims/capture.mjs` 逐帧调用 `SIM.render(t)` |
| Anatomy | `1482e8469b0a9e0d8cc18ea2740a01423d29ae80` | 自编构建器调用 `kit/iso-kit.mjs` 的几何/等轴测投影/结构图页面函数；原生 `scripts/capture.mjs` 输出 PNG |

Anatomy 结果是**原生静态结构图**，不是原生视频。未把上游示例、展示片或他人图片充作本次验证。Machine/Teardown 的测试视频是静音技术样例，不是用户最终成片；主流程按原声时间编排并保留原声。

## 可复用入口

需要 Node 20+、npm、系统 Chromium、Python 3/Pillow、FFmpeg。`adapters/prepare.py` 校验完整 pin，使用 `git clone --shared` 建立隔离 detached checkout（不修改缓存源码），安装锁定依赖，在隔离副本施加 Linux SwiftShader 兼容补丁。

```bash
python3 adapters/prepare.py --sources /path/full16/sources --runtime runtime

# Machine：页面须真实定义 lab.film('main', {len, shots, events}) 并 lab.start()
python3 adapters/native_record.py machine \
  --source runtime/machine --input examples/machine/page.html \
  --root . --out artifacts/machine.mp4 --width 480 --height 640 --fps 15 --seconds 4

# Teardown：传入目录，其 main.js 须使用 runSim，render(t) 应是纯时间函数
python3 adapters/native_record.py teardown \
  --source runtime/teardown --input examples/teardown \
  --out artifacts/teardown.mp4 --width 480 --height 640 --fps 15 --seconds 4

# Anatomy：构建器是本目录自编；它调用原生 iso-kit，截图则是上游 capture.mjs
node examples/anatomy/build.mjs runtime/anatomy artifacts/anatomy.html
python3 adapters/native_record.py anatomy \
  --source runtime/anatomy --input artifacts/anatomy.html \
  --out artifacts/anatomy.png --width 640 --height 720
```

Machine 页的 importmap 指向本地 `three@0.170.0`。本次未调用 CDN、Poly Haven HDRI 或 Google Fonts。Teardown 原生构建器将自己的 Three.js/字体/CSS 打入 HTML。Anatomy 原生 `pageHtml` 内联 CSS，中文使用系统 Noto。`prepare.py` 的 Machine npm 依赖固定 `playwright@1.58.2` 与 `three@0.170.0`；Teardown 使用上游 `npm ci`/package-lock。具体 lock 与实际运行版本保存在 `evidence/`。

`native_record.py` 不改写用户镜头、不假定任何“通用特效 JSON”：Machine 输入是原生 HTML；Teardown 输入是原生 `main.js` 工程；Anatomy 输入是已构建的原生 HTML。Teardown 也可传 `.html`，但按上游规则，该分支必须实现 `window.seek(t)`，不能把只有 `SIM.render(t)` 的构建页直接作为 `.html` 传入。原生构建目录模式已验证。

视频完成后适配器独立检查：进程退出、文件存在、H.264 尺寸、ffprobe 实读帧数、时长、FFmpeg 全帧解码；输出三个时点的 PNG 和 SHA-256 sidecar。默认拒绝已有目标文件、sidecar 和验证 PNG。只有显式 `--overwrite` 才清理并替换同名产物，避免误删用户成片，也避免上游编码器失败后误验旧片。样例批处理重跑可显式设置 `SPATIAL_OVERWRITE=1`。FFmpeg 包装器限制解码、滤镜和编码最多 2 线程。它不自动配音、不联网下载素材、不伪造用户审批。

## 样例内容与边界

- Machine：原创 12 齿/24 齿理想齿轮对。输入 60 rpm，输出 30 rpm，方向相反；由 `lab.time` 计算转角，不靠随机迭代。齿形沿用原生 `GEO.gear` 的“involute-like”近似，明确为运动学示意；不是可制造齿廓、碰撞、摩擦、效率或受力验证。
- Teardown：原创螺栓、带孔板件、垫圈、带孔螺母分解图。环状纹路仅示意螺纹位置，不是螺旋加工模型。展示装配顺序，不声称工程受力或紧固验证。
- Anatomy：原创“输入资料 → 结构与证据 → 输出表达”三层等轴测概念结构。板厚、层距不代表实际数据、耗时或因果强度。输出尺寸由原生截图器选择 `main` 后加 6px 边距决定，因此 PNG 不等于视口大小。

## 兼容处理与实际复核

- Machine 原生 Linux 启动器强制 Vulkan；隔离副本切换 `--use-angle=swiftshader --enable-unsafe-swiftshader`，增加系统 Chromium 可执行文件配置。Teardown 的 Linux 参数补同样的软件 WebGL 配置。上游核心模型、时间 API 和录制逻辑保留。
- Machine 首次样例把 `MAT.paint` 误传为字符串，原生日志提示材质属性警告；已修正为 `{color: ...}`。首次默认 2048px/16 blur samples 阴影的软件预览很慢，主动停止该次，保留日志。最终样例明确设置 512px 阴影、4 blur samples，并关闭 AO/bloom；这是样例预览质量设置，未宣称原生默认的完整摄影品质。
- 视觉复核将 Teardown 初版实心螺母/板件改为明确通孔，将 Anatomy 被层板遮挡的文字补成外置可读标签，再重新捕获。Machine 初次可解码版本的竖屏镜头过近，复核后拉远/下移构图并补明确的运动学示意标注，最终版本以 artifacts 为准。
- Machine 此 pin 的 `__film.seek()` 只能向前，早时刻必须新载入页面；不要倒退调用后当作重置。传给适配器的 `--seconds` 应与页面显式 film 长度一致，不要依赖上游自动外推片长。Teardown 设计为纯时间函数，另有 0→2→0 的像素一致性检查。`adapters/verify_pages.mjs` 也检查本地加载/无页面异常，以及齿轮输出关系。

## 运行隔离

本地交付：`/workspace/tasks/n9Tnux-skill-full16/spatial-engines`。
远端执行：机器 DySY9t 的 `/root/koubo-full16/spatial-tests`。

`run-samples.sh` 从脚本所在目录顺序执行样例。`install.sh` 可用 `SPATIAL_SOURCES` 指定完整源码目录；默认值为本次远端缓存目录。独立调用以上 Python 适配器同样支持任意路径。
独立 systemd 单元以 `workspace-AQDJgX-spatial-` 开头；记录见 `RUN-NOTES.md`。不要修改 `/root/koubo-full16/cache/full16/sources`。runtime checkout 使用 shared git 对象，需要保留原缓存才能进行后续 Git 操作；可执行工作树本身完整，交付包不包含 runtime。
