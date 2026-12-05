# 可执行接入建议（命令已对源码；本审计未执行render）

以下 `$AUDIT_ENGINES`、`$AUDIT_WORK` 必须指向完整独立clone与项目目录。`sources/` 是部分源码研究副本，不能当安装树执行。不要修改旧包或把它指为输出目录。`engines.lock`短pin已在 `source-index.json` 解析为完整40位commit；完整clone后checkout该commit，并保存实际依赖lock/integrity、运行时版本。

## 1. kid-papercraft：无渲染CLI，保留为灵感/提示词模块

完整Git tree只有13个文件：6种语言/入口Markdown、LICENSE、展示媒体。原生输入是生日对象/年龄/画幅/角色/可选形象，输出是三段提示词和配音建议。它既无 `package.json`/Python脚本，也无可调用的Gemini请求实现。

原生可执行边界是**读取并生成prompt**。如果后续交给模型，须使用真实provider adapter及其当前API schema，不能发明 `kid render job.json`。用于用户资料筛选段时，建议原创可控paper模板，记录renderer为实际anidoodle/Pillow，inspiration为kid；生日角色和展示片不纳入用户成片。

证据：[锁定SKILL](https://github.com/kaomei/kid-papercraft/blob/cacaa13384bf627c1076e74c960b3dbbf30d9e5c/skills/kid-papercraft/SKILL.md)、本地 `sources/kid-papercraft/tree.json`。

## 2. anidoodle：优先对接真实Film/Shot合同

引擎位置是 `skills/anidoodle/engine`，不是仓库根目录。默认Canvas/Playwright路线不必安装可选Remotion。

```sh
AUDIT_ANIDOODLE="$AUDIT_ENGINES/anidoodle/skills/anidoodle/engine"
cd "$AUDIT_ANIDOODLE"
npm install --omit=optional
npx playwright-core install chromium
node tools/scaffold.mjs "$AUDIT_WORK/paper-audit" --linked --film paperAudit --size 1080x1440 --duration 12 --fps 30 --bpm 60
cd "$AUDIT_WORK/paper-audit"
# 此时只是空白起步工程；先实现src/canvas-core/paperAudit.ts的真实绘制。
node "$AUDIT_ANIDOODLE/tools/still.mjs" paperAudit --frames 0,60,180,358 --sheet out/review.png
node "$AUDIT_ANIDOODLE/tools/render.mjs" paperAudit --workers 1 --out out/paper-audit.mp4
```

`--linked`让项目使用引擎，项目代码可独立留存。新项目需生成film模块和host模块；不只是把一个helper复制进repo即可。

原生TypeScript核心（省略可选扩展）：

```ts
type Shot = {
  id: string;
  start: number; end: number; // 帧，end exclusive
  draw: (ctx: Ctx, local: number, env: Env) => void;
};
type Film = {
  meta: {
    title: string; W: number; H: number; fps: number; bpm: number;
    durationFrames: number;
    onTwos?: boolean; step?: 1|2|3;
    holds?: [number,number,string?][];
    quiet?: [number,number,string?][];
  };
  assets: {images: Record<string,string>; fonts?: Record<string,string>};
  shots: Shot[];
  audio?: FilmAudio;
};
```

约束源 `film.ts:validate`：尺寸/fps/总帧为正整数；`60*fps/bpm`须为整数；shots连续覆盖[0,durationFrames)，切点在beat网格上。不要将原声秒数直接当帧数。可选将每帧作为一个beat以适配已确定的语义切点，或把切点吸附/重新分组并记录误差；不能无记录移动口播。

`meta.onTwos`声明本身不保证绘图每两帧改变，绘制要用量化后的局部帧。纸纹/撕边的随机性按seed和物件ID稳定，不能每帧重采样导致闪烁。`render.mjs`会写视频sidecar SHA并做前后顺序确定性探测，但仍不替代视觉审查。

证据：[Film合同](https://github.com/alexgreensh/anidoodle/blob/4ae27d2c281fcfd01bce87ab13dc5ad4df81a795/skills/anidoodle/engine/src/canvas-core/film.ts)、[scaffold](https://github.com/alexgreensh/anidoodle/blob/4ae27d2c281fcfd01bce87ab13dc5ad4df81a795/skills/anidoodle/engine/tools/scaffold.mjs)、[render](https://github.com/alexgreensh/anidoodle/blob/4ae27d2c281fcfd01bce87ab13dc5ad4df81a795/skills/anidoodle/engine/tools/render.mjs)。

## 3. stickman：A与B、B子路线分别接

- A：模型导演/分镜提示与可用授权工具生成，完整工作流受服务、登录、素材和费用约束。
- B1–B4：`autopilot.mjs`→`autopilot-core.mjs`验证→`autopilot-render.mjs`，用 `@napi-rs/canvas=0.1.100`、`sharp=0.35.5` + FFmpeg实际本地渲染。
- B5：`character-explainer.mjs`原创代码场景路线；不是B1–B4 manifest renderer。
- B6：Python/NumPy/Pillow/OpenCV与角色/空间/动作合同，经 `b6-dynamic-meme.mjs`路由；不能拿B1模板顶替。

```sh
cd "$AUDIT_ENGINES/stickman/skills/directing-stickman-videos"
npm install
node scripts/autopilot.mjs doctor
node scripts/autopilot.mjs workflow --style B1 --ratio 9:16
node scripts/autopilot.mjs init "$AUDIT_WORK/stickman-audit" --style B1 --ratio 9:16
# 填入真实原声、字幕、场景、资产和reference_review；init仅为scaffold。
node scripts/autopilot.mjs validate "$AUDIT_WORK/stickman-audit/project.json" --seconds 12
node scripts/autopilot.mjs preview "$AUDIT_WORK/stickman-audit/project.json" --seconds 12
```

原生初始化骨架：

```json
{
  "version": 1, "style": "B1", "width": 720, "height": 1280, "fps": 30,
  "voice": {"path": "narration.wav", "lead": 0, "tail": 0},
  "captions": [], "shots": [], "sfx": [],
  "reference_review": {"author_id": "", "capability": {"mode": "sample_target", "environment": "", "limitations": []}}
}
```

空数组不会通过生产校验。各shot的start/end为秒，layers的keyframes使用 `t,x,y,w,angle,alpha,progress` 等；字幕为start/end/text。B1的pose atlas不是任意角色动作库；代码严格限制可用pose和图像类型。B1–B3只原生支持16:9/9:16，不能把原3:4节目目标悄悄塞进此schema。

上游 `approve PROJECT --note ... --visual-review ...`记录真实用户审批，`render`核验预览/输入/审批hash。此审计不生成审批文本，也不建议伪造上游sample approval。可在主自动流程中保持原声段落和实际本地审查，但对上游需审批的原生路线明确其就绪状态。

证据：[autopilot入口](https://github.com/kaomei/stickman-video-director/blob/f59453689af24255aa5989151fc9ab83f4d6357c/skills/directing-stickman-videos/scripts/autopilot.mjs)、[validator](https://github.com/kaomei/stickman-video-director/blob/f59453689af24255aa5989151fc9ab83f4d6357c/skills/directing-stickman-videos/scripts/autopilot-core.mjs)。新做SVG线条人物可以满足某些动作诉求，但须标为本包原创，不是上述B路线已接通。

## 4. vox-director：默认API链与本地局部分开

默认链是真程序，非仅提示词：

```sh
cd "$AUDIT_ENGINES/vox-director"
# 以下全链包含外部API；只有项目、凭证、上传与费用授权齐备后执行。
python3 scripts/keyframes.py "$AUDIT_WORK/vox-project"
python3 scripts/clips.py "$AUDIT_WORK/vox-project"
python3 scripts/audio.py "$AUDIT_WORK/vox-project"
python3 scripts/assemble.py "$AUDIT_WORK/vox-project"
```

输入 `<project>/beats.json`，多阶段会写回keyframe/clip/audio路径。参数至少包括aspect、beats及每拍narration/scene/headline等；具体字段取对应脚本及examples，不能把本包effect-contract当其原生schema。

本地元素抽取合同：

```json
{"card":"/absolute/poster.png","elements":[
  {"name":"article","bbox":[10,20,210,320],"mode":"crop"}
]}
```

`python3 scripts/extract_elements.py PROJECT` 的 `crop`分支是Pillow本地裁切，`cutout`走provider上传/去背景；不是同样免费。不要默默使用带版权示例图。

可复用的本地绘制API是真实的：`Layer(image_path, keys, sway, pulse, shadow)`，keys元素为 `{t,x,y,s,r,a,e}`；有fly_in/drop/slap等辅助。`motion.py`顶层 `render()`、`build_act()` **不通用**：硬编码crest/seven/ronaldo/trophy/king/y2008名称及位置；`__main__`忽略注释中的W/H/fps/seconds参数，只调用 `render(project_path)`。`mg_scrapbook.py`硬编码足球片尾和5张卡摆位，`confetti`等素材也须先具备。

接入建议：单独写本包 `vox_local_adapter.py`，只复用有许可的Layer/ease函数或独立实现，显式读取宽高fps/总帧/layers/背景，按 `frame/fps`驱动，保留原声。每帧状态/纸屑要可重复，检查FFmpeg退出码，禁止输出文件存在即判成功。此适配器尚未在本审计实现或实跑；这比直接给示例CLI喂任意job更诚实。

证据：[本地说明](https://github.com/Alisa0808/vox-director/blob/6a85a7c341610442a6a5b1885e6e0217ab82a11f/references/local-engine.md)、[motion源码](https://github.com/Alisa0808/vox-director/blob/6a85a7c341610442a6a5b1885e6e0217ab82a11f/scripts/motion.py)、[mg源码](https://github.com/Alisa0808/vox-director/blob/6a85a7c341610442a6a5b1885e6e0217ab82a11f/scripts/mg_scrapbook.py)。

## 5. machine：自编模型与真实film recorder

```sh
cd "$AUDIT_ENGINES/machine"
npm install
npx playwright install chromium
# 将kit/template.html复制到独立工作树并正确指向kit；编写自己的几何、方程和说明。
node scripts/inline.mjs "$AUDIT_WORK/machine-lab/page.html"
node scripts/record.mjs "$AUDIT_WORK/machine-lab/page.html" "$AUDIT_WORK/machine-lab/still.jpg" --w 1080 --h 1440 --ss 1 --stills 0,2,5
node scripts/record.mjs "$AUDIT_WORK/machine-lab/page.html" "$AUDIT_WORK/machine-lab/clip.mp4" --w 1080 --h 1440 --ss 1 --fps 30 --from 0 --to 12
```

`inline.mjs`只内联lab-kit标记，不等于供应链全部离线；template的Three.js importmap和Google字体仍需本地镜像/允许网络。保持同版路径，先用真实template做完整依赖校验。

原生JS影片合同：

```js
lab.film('main', {
  len: 12,
  shots: [{t: 0, az: 35, el: 14, dist: 2.2, target: [0, .3, 0]}],
  events: [
    {t: 0, beat: ['01', '输入', '原声对应的可读说明']},
    {t: 4, set: {cut: 1}, slider: {id: 'in', to: 80, dur: 1}},
    {t: 9, beat: ['03', '结果', '单位与假设']}
  ]
});
lab.start();
```

`record.mjs`等待 `window.__film.ready`/`loaded()` 后用step推进；默认autoFilm约28秒，口播适配应显式定义len/时间，不偷偷加片尾。`seek`在该pin只前向，反向检查用重建页面；`onTick`如果累积随机或步长敏感，还须验证输出与步进计划绑定。Recorder虽然有WebGL lost guard，编码完成仍需ffprobe帧数/时长/全解码独立检查。场景真实尺寸和求解器由作者代码承担，不能输出没有单位/来源的伪物理数字。

证据：[film API](https://github.com/AirsupHQ/machine-skill/blob/e0bd066ac5beaf48512935de2fc0f0e55636853a/kit/lab-kit.js)、[record](https://github.com/AirsupHQ/machine-skill/blob/e0bd066ac5beaf48512935de2fc0f0e55636853a/scripts/record.mjs)、[template](https://github.com/AirsupHQ/machine-skill/blob/e0bd066ac5beaf48512935de2fc0f0e55636853a/kit/template.html)。

## 其余11项的真实接口，不承诺本次跑通

| 项 | 入口 / 输入 | 适配重点 |
|---|---|---|
| remotion | `npx remotion render src/index.tsx CompositionId out.mp4` | 真实CompositionId和运行时版本；不要把skills仓库当npm runtime。 |
| seecode | `node skills/seecode/scripts/seecode.mjs render spec.json`；`... export x.html --formats png,mp4` | `SC`只是旧包shell函数；common + type schema；将语义节拍写入实际镜头时间。 |
| anatomy | `node examples/dial-indicator/build.mjs`、`node scripts/capture.mjs page.html --out shot.png` | 首个命令仅验证上游例子。新用户对象要自编，视频需自建时间入口/捕获器。 |
| anima | `bun --bun node_modules/@redwilly/anima/dist/cli/index.js render scene.ts -s SceneClass -o clip.mp4` | 锁0.1.27；Linux中文字体；Scene不是JSON特效名称。 |
| teardown | `node sims/build.mjs ./custom-scene`；`node sims/capture.mjs scene --size 1080x1440 --dpr 1 --fps 30 --out clip.mp4` | runSim/stage3d与纯时间函数；系统GPU兼容。 |
| tinycharts | `bun tinycharts/build/new.mjs TYPE OUTPUT_DIR` | NC许可先分流；输出HTML需要另加视频时序。 |
| shotcraft | 独立Remotion工程引用合法模板/组件，再按Composition render | workbench/render-demos不是任意主题接口；不要把他人demo当用户新片。 |
| talkcraft | `scripts/render_shots.mjs`等仅在其项目/shotbook结构内调用 | NC许可；不能直接拷脚本到主包假定运行。 |
| sweety | `python scripts/handdraw_video.py doctor JOB_DIR`，依次build/render/verify/finalize | `JOB_DIR/job.json`；艺术证据/字幕相等/声音/preview状态；runtime_fixture不能final。 |
| simon | `skills/whiteboard-video/bin/wb new TITLE`，scenes/stills/render/mix/build | wb后有lib/render.js，真实渲染；build含外部TTS，config是项目设置而非通用job。 |
| hypit | `hypit paths --project PROJECT`、`hypit plan PROJECT/build.svrun --project PROJECT` | 先解析冻结图和runtime/provider费用；源码framework不是旧包已接通；未证明剪映工程导出。 |

上述入口存在性由Git tree核对，生产命令还需逐项安装/执行验收。旧包没有相应实际调用的项目，状态应保持 `source_inspected` 或 `available_after_adapter`。
