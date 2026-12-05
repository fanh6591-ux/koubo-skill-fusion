> 主包命令使用 adapters/story/ 下适配器；这里的 artifacts、minimal-inputs.tar.gz 位于独立私有验证工程中。

四个叙事引擎已经实际运行上游原生渲染代码，各有中文与既有真人口播样例。没有调用付费 provider，也没有把原创通用渲染器冒充这些引擎。测试范围为短样例，不能据此声称上游所有风格、服务或任意内容都已验收。

| ID | 实际执行入口 | 最终样例 | 实测边界 |
|---|---|---|---|
| stickman | `autopilot-core.loadProject` → `autopilot-render.render` | B1，960×540，4.64s/116帧 | 原生 preview 路径覆盖完整短样例；保留上游 pending review，不伪造用户批准。B2–B6、provider 路线未测。 |
| vox-director | 原生 `scripts/motion.py:Layer.draw/state/ease` | 960×540，4.64s/116帧 | 原创 JSON 接入动态图层；不是默认硬编码 CR7 demo，也未测 AtlasCloud 服务生成。 |
| sweety | 原生 FilmBuilder → video_renderer → video_verifier | 960×540，5.60s/140帧 | production 非 runtime_fixture；上游 `engineering_passed_review_required`。已看实际关键帧，但未调用 finalize。 |
| simon-skills | 原生 whiteboard-video Scene DSL → rough.js → render.js/Playwright | 1920×1080，4.64s/116帧 | 提供实际录音和短语时间，未调用火山 TTS；只覆盖 whiteboard-video 子技能。 |

`artifacts/*.mp4` 是最终视频；`MANIFEST.json` 与 `SHA256SUMS` 是冻结清单。`evidence/output-checks.json` 为28项媒体检查，`output-guards.json` 为4个拒绝覆盖检查。原生样片及所有截图保留；文件名含旧106帧编号的 Vox 图片只作为早期调试历史，最终依据 manifest 的116帧图。

**给主安装器的入口。** 五个 `adapters/` 文件均可直接复制。所有渲染器要求显式 `--source --project --output`，源码路径不固定在 `/root`。默认拒绝已有 MP4；仅显式 `--overwrite` 可重写。先由全16 bootstrap 下载并核验锁定源码，再调用：

```bash
python3 adapters/setup_engine.py --engine vox-director \
  --source "$LOCKED_SOURCE" --runtime "$ENGINE_RUNTIME"
```

setup 在独立 detached worktree 装依赖，stdout 返回 JSON：`runtime_source`、`python`。安装日志走 stderr。原锁定源码的 tracked 文件不修改；工作树的 npm lock 更新仅属于运行环境。复用 runtime 时仍核验 commit。Vox 新建 runtime 的这条 setup 已完整实测；其余三项依赖在自己的隔离源码目录按同样命令安装并实际渲染。不要把 setup 成功计为 render 成功。

系统前置依赖：Node >=20、npm、Python3+venv、FFmpeg/ffprobe、Noto CJK 字体及 Chromium 所需系统库。实测 Node20.19.2、Python3.13、FFmpeg7.1.5-0+deb13u1；准确 pip/npm 锁见 evidence。

- Vox：Pillow，原生 Layer 由适配器 import，不需要 API key。
- Stickman：原生 package.json 的 `@napi-rs/canvas`、`sharp`；fonttools 用于从 TTC 提取独立 OTF。系统 `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` 不能直接交给其上游 cmap 检查器。本例用相对路径 `../NotoSansCJK-Regular.otf`，完整字符覆盖检查仍执行。
- Sweety：原生 `scripts/requirements.txt`（Pillow/numpy/scipy/requests/fonttools/pypinyin/jieba）。中文 font.path/index 在 job.json，默认本例为上述 Noto TTC/index0；跨系统须改为本机实际字体路径，再重新 build。
- Simon：原生 whiteboard-video package.json（Playwright1.58.0、roughjs、lz-string）；其 postinstall 下载浏览器。实测缓存 `$HOME/.cache/ms-playwright/{chromium-1208,chromium_headless_shell-1208}`。自定义缓存时，安装与运行均设置相同 `PLAYWRIGHT_BROWSERS_PATH`；运行服务须设置稳定 HOME。无须伪造 `CHROMIUM_PATH`，上游 launch 不读取它。中文原生字体为源码 `assets/fonts/Xiaolai-Regular.ttf`（OFL）。

完整最小输入在 `minimal-inputs.tar.gz`，解压保留 examples 相对关系。以下 source 均应注入已准备好的 runtime_source；Python 使用 setup 返回的解释器。

```bash
"$ENGINE_PYTHON" adapters/vox_local.py --source "$VOX_RUNTIME_SOURCE" \
  --project examples/vox.json --output out/vox.mp4
node adapters/stickman_native.mjs --source "$STICKMAN_RUNTIME_SOURCE" \
  --project examples/stickman/project.json --output out/stickman.mp4
node adapters/simon_native.mjs --source "$SIMON_RUNTIME_SOURCE" \
  --project examples/simon.json --output out/simon.mp4
"$ENGINE_PYTHON" adapters/sweety_native.py --source "$SWEETY_RUNTIME_SOURCE" \
  --project examples/sweety --output out/sweety.mp4
```

输入约定：

| adapter | 输入 |
|---|---|
| Vox | JSON: width/height 偶数、fps1..60、duration 对齐帧网格、audio 相对项目路径、background、layers[]；每层 path/keys[{t,x,y,s,a,r,e}]/z/shadow/sway/pulse。关键帧位置使用原生 Layer 语义。 |
| Stickman | 上游原生 project.json；包含 style、画布、voice、captions、shots/layers、真实 reference_review 与 ambience/audio_cuts。完整本例即可运行。不要自动伪造 `voice.contains_sfx`。 |
| Simon | JSON: fps、scenes[{id,duration,audio,beats[{start,end,text,elements[{op,args}]}]}]；op 支持 text/rect/ellipse/arrow/line/person/robot，参数传给原生 Scene 方法。duration 和 beats 必须来自实际音轨。 |
| Sweety | 原生完整 job 目录：job/design/storyboard、style决策、drawing-plan+preflight、实际图像复核、原声+alignment。适配器不会生成虚假审核。冻结样例有绑定图片 SHA 的真实代理看图记录；新素材必须重新看图，不能复用该记录。 |

依赖/内容状态分开：主 bootstrap 管安装与 source integrity；规划器按内容选对应原生 schema；适配器运行；检查 MP4 与实际帧；保留真实视觉/听音复核状态。四项都不是仅 CLI help，主包可将此次状态标为 `native_render_sample_passed`，不要标为“所有上游能力全通过”。

原声处理必须披露：样例取自用户既有剪后视频98.44–103.08秒，没有新配音、变速或变调。原字幕的102.68秒切点过近，因此延长到自然停顿；仅4.4–4.48秒对末尾房间底噪做淡出，4.48–4.64秒静音，前4.4秒PCM不变。见 `examples/audio-provenance.json`。Sweety 另外以50Hz/Q8/-30dB窄带去除原声驻留低频，其原生混音还会执行 `highpass=f=70,loudnorm=I=-20:TP=-2:LRA=7`；最终不是 PCM 原样。其余三个保留同一已声明输入，MP4 AAC 重编码。Simon 原生 concat 带一个AAC包的时间基移位，按视频PTS对齐后的误差15采样（0.313ms），相关性0.9998；不是21ms的画声错位。

许可证：四个锁定源码根许可证均 MIT，副本和 hash 在 `evidence/licenses/`。Simon Xiaolai 字体与 Noto CJK 的独立字体许可也保留。未将根 MIT 泛化成第三方素材/字体的统一许可证。具体提交和未修改的原生入口hash见 MANIFEST/receipt/source-state；自己的 Stickman npm 安装改了 package-lock，渲染器源码未改，主 cache 未写。
