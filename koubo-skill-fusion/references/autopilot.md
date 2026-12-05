> 3.0.1说明：本文保留旧工作流的参考内容。完整安装与执行以 `README.md`、`references/full16-quickstart.md`、`references/full16-use-policy.md` 和 `SKILL.md` 为准；默认先装齐16项，再逐项研究、积极尝试并尽可能调用。下文历史脚本示例不替代统一入口的全16检查。

# 普通口播视频自动模式 · 执行手册

## 能力边界

输入只需一个视频。宿主智能体负责理解、决策、编排、执行和检查，不要求用户自己完成中间步骤。脚本不会调用大模型自动产出分镜；它提供可靠的测量和执行工具。使用者在 Claude Code 等能执行技能的宿主中上传/指定视频即可触发完整流程；单独运行某一个 Python 命令只完成该阶段。

本次升级延续原有 3:4 合成模板。9:16、多人跟踪、移动人物自动重构图、BGM 自动选曲和精细逐字卡拉 OK 字幕不是本次已实现的功能。人物裁切来自智能体看抽帧后的判断；默认整帧 contain，先避免裁脸。不同位置出现的人必须多点检查，无法可靠裁切就保留完整画面。

## 一次性环境

原有多引擎环境：按照 README 安装并跑 doctor。普通口播新增本地转写：

```bash
bash scripts/install_asr.sh
source scripts/ksf_env.sh
KSF_PY="$KSF_HOME/runtime/asr/bin/python"
```

Python 3.9+，FFmpeg/ffprobe，推荐足够内存的 CPU 机器；`small` + CPU int8 是入门配置。复杂中文、专有名词、多口音可选择 `--model large-v3` 并预留更多算力。模型首次下载需要联网。基础接口依据 [faster-whisper 官方文档](https://github.com/SYSTRAN/faster-whisper)，安装固定 faster-whisper 1.2.1，并约束 PyAV <19，避免已知音频解码接口冲突（[上游问题](https://github.com/SYSTRAN/faster-whisper/issues/1589)）；完整安装版本保存在 ASR 环境的 installed-versions.txt。ASR 不是逐字真值；不能声称自动识别永远准确。

依赖失败先自行检查、修复；如已有能产出同样时间戳 JSON 的转写工具可复用。禁止把缺少本地 ASR 变成要求用户手写文案。无可用转写方式时明确报出具体阻塞。

## 1. 自动分析原片

选安全的工作目录名，不把用户标题拼接为 shell 代码。为每次运行新建工程，不覆盖旧工程。

```bash
"$KSF_PY" "$KSF_SKILL/scripts/raw_video.py" analyze "/绝对路径/口播.mp4" \
  --out "/绝对路径/工程/analysis" --language zh --model small
```

输出：

- `original-probe.json`：原片参数；`manifest.json`：归一化参数、帧数与输入校验值。
- `source.mp4`：正确应用旋转后的 30 fps / H.264 / SDR 基线素材，音视频同在。
- `speech.wav`、`transcript.json`、`transcript.md`：带词/句时间戳的转写。
- `frames/`：分布抽帧供宿主看画面；不是声称已经做过人脸检测。
- `silences.json`：音量阈值检测到的停顿候选，不直接代表“应该删除”。
- `edit-plan.template.json`：空剪辑计划骨架。

HDR 当前会明确拒绝直接归一化，防止色彩发灰。若工具环境支持，可先用 FFmpeg 的 zscale/tonemap 做 SDR 副本，保留原文件并抽帧比对；完成后对 SDR 副本重新分析。若无法完成色彩正确的转换，应说明具体问题。

看所有抽帧；追加查看有移动、遮挡、字幕或裁切风险的位置。核听专有名词、数值、低概率词与剪切候选前后至少约 0.5 秒。保留真实的犹豫、反问和情绪停顿。不要给不确定内容打一个虚假的高 confidence 来绕过校验。

`--transcript path.json` 是系统集成/测试接口，可接已有转写，不是要求用户提供的输入。结构是 `{"segments":[{"start":0.2,"end":1.2,"text":"你好","words":[{"start":0.2,"end":0.6,"text":"你"},{"start":0.6,"end":1.2,"text":"好"}]}]}`；时间对齐归一化素材。没有词级时间戳时，任何语音删除只能发生在完整句段边界。

## 2. 智能体生成策略与剪辑计划

先理解整条口播，再出策略。不能仅用正则寻找“首先/百分比/但是”决定全片。

策略包含：主题、受众、语气、各拍原话和原片时间、观众要理解的点、画面目的、首选效果和降级、证据需求、是否保留自然口播。短片无需硬切 4–5 章；连续完整解释也无需强行剪断。

`edit-plan.json` 仅描述删除。原始顺序保持不变。

```json
{
  "source_duration": 30.0,
  "cuts": [
    {
      "start": 8.2,
      "end": 9.6,
      "kind": "silence",
      "confidence": 0.98,
      "reason": "实听确认是句间冗余静音，保留两端呼吸"
    }
  ]
}
```

上面的秒数是**格式示例，不能套到用户视频**。

约束：

- `source_duration` 取 manifest；cuts 可为空，没必要删就不删。
- `kind` 仅支持 `silence` / `retake` / `filler`；每一项有具体 reason、0.95–1 的 confidence。
- silence 必须由实测区间支持，且两端至少留 100 ms，同时不能与已识别语音重叠。建议缩短长静音后仍留 0.25–0.45 秒自然停顿，语义需要更长时保留。
- retake/filler 额外有 `evidence` 字符串，写听到的实际重复/口误及为何可删；保留完整正确的一次，不能删限制条件、否定词和事实修正。
- 不允许在词内部剪开，禁止时间越界/重复覆盖/删除到不足一秒。切点向内吸附到 30 fps 帧边界。
- 程序只能检验结构和时间边界，不能验证 reason/evidence 的真实性；智能体必须实际核听。

先验证：

```bash
"$KSF_PY" "$KSF_SKILL/scripts/raw_video.py" apply "/路径/工程/analysis" "/路径/工程/edit-plan.json" \
  --master "/路径/工程/master" --validate-only
```

失败时修改决策，不跳过检查。raw 路线会创建 master，**不要先调用 new_project.sh 往同一 master 写文件**。

## 3. 执行剪切，统一时间轴

```bash
"$KSF_PY" "$KSF_SKILL/scripts/raw_video.py" apply "/路径/工程/analysis" "/路径/工程/edit-plan.json" \
  --master "/路径/工程/master" --title "视频标题"
ln -s "$KSF_RUNTIME/remotion/node_modules" "/路径/工程/master/node_modules"
```

公共素材是实际文件；仅 node_modules 允许链接。输出：

- `public/camera.mp4` 与 `audio.m4a` 同一剪辑结果。
- `src/captions.json` 和 `captions.srt` 使用剪后的秒数，字幕按词分组，默认每组约 18 字/3.5 秒以内；异常长单词或没有词时间的长句由智能体另行检查，不假造精确逐字时间。
- `timeline-map.json`：每段的 source_start/end 与 output_start/end、真实删除清单及剪后总帧数。
- `src/index.tsx` 和 `src/spec.json`：可以接入原有动画/卡片的主工程骨架。初始 cards 为空；这只表示预处理完成，不能当作全部剪辑完成。

映射：保留片段内 `输出时间 = 原片时间 - source_start + output_start`。删除区间没有输出时间。最终特效、章节和结尾按**剪后字幕**重新定位并核实，禁止不加判断地把原始秒数写入 spec。

## 4. 生成真正的镜头并合成

按 SKILL.md 的语义选型和 skill-playbook 制作真实镜头。基础模板支持 quote / shot / photo / stat / chips / list / stamp / doubts / video。图解需要原创内容；3D、纸艺、复杂过渡可以先用对应引擎产出 MP4，再作为 video 卡。

主卡最多一个；资料浮层最多一个。字幕和人物常驻安全区。章节卡默认占开章约 2 秒；重要图解不要被章节卡遮住，合理调整起点或模板。尽量每段保持统一美术风格，不为“不同”强行更换所有字体和配色。

`raw` 模式无图解段落在大展板展示人物，有图解时显示下方人像小窗。先看抽帧再调整 `input.camera.rect` 和 `fit`；默认 contain 不切人。已有烧录字幕的原片不能盲目走这一模式叠字幕。

```bash
"$KSF_PY" "$KSF_SKILL/scripts/validate_master.py" "/路径/工程/master"
cd "/路径/工程/master"
npx remotion bundle src/index.tsx --out-dir build
npx remotion still build Main check/frame.png --frame=75 --browser-executable "$KSF_CHROME"
npx remotion render build Main out/final.mp4 --concurrency=2 --browser-executable "$KSF_CHROME"
```

并发根据实际机器内存调整，不照抄旧文档中的 8。除了 npx 返回码，检查输出文件存在、有音视频、时长正确、抽帧可读，并听关键接缝。validate_master 只检查结构、素材存在和时间范围，不负责证明视觉好看或引用正确。

## 5. 完成标准与恢复

1. 每一处 cut 前后都核听；必要时保留更多原话或撤销 cut，建立新 master 重新生成。
2. 每个效果开始/中段/结束、每个章节与收尾抽帧；长片额外均匀抽至少 16 帧。短片按内容取点，不重复同一帧凑数量。
3. 对比成片视频总帧数与 timeline-map.duration_frames，允许封装的音频尾差约 0.1 秒；有更大差异先修复。
4. 人物清楚、字幕完整、无二重字幕、无错裁脸、无失踪素材、无白屏黑屏、无残留演示文字。数值和引用与口播及真实出处一致。
5. `qa.md` 写实际检查方法、结果和没查到的部分，不能把“生成测试帧”写成“真人视频效果已验证”。
6. 复杂镜头失败最多针对性修复两次，仍失败改二维示意/基础卡片；转写失败、音轨损坏和最终无法合成是实质阻塞，明确报告。
7. 交付成片 MP4、SRT、简短说明及可选工程。用户明确只要分析时才只交策略。

分析/应用失败留下的目录用于排错；重跑使用新的目录，避免旧文件被误认为成功结果。源视频始终保留。
