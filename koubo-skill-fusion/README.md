# 视频、口播稿与文字统一制作 Skill 4.0.1

把已有口播制作和HTML动画接到一个入口。视频先理解画面与讲解；口播稿制作带真实旁白的动画；普通文字默认生成HTML。三条路线共用内容计划、完整16技能库和依赖缓存，仍由宿主智能体负责理解、编排和审阅。

```bash
export KSF_HOME="$HOME/.koubo-skill-fusion"  # 已安装时沿用原目录
bash install.sh                           # 16个锁定完整源码；已有一致缓存直接复用
python3 koubo.py unified setup --profile all
PY="$KSF_HOME/full16/unified-runtime/venv/bin/python"
"$PY" koubo.py unified init /path/article.txt --kind text --out /path/project
# 宿主阅读输入与技能，填写project/plan.json；初始化不会自动生成理解结果
"$PY" koubo.py unified validate /path/project
"$PY" koubo.py unified build /path/project --out /path/output
```

`--kind script`默认视频，`--kind video`默认HTML；`--target html|video|both`覆盖默认。视频输入先运行 `unified inspect PROJECT --asr`；无声片省略ASR。脚本音频可来自 provided 或 Simon在线TTS，后者构建时加 `--allow-network-tts`；这是网络调用，不是本地语音模型。仅HTML用`setup --profile html`即可，另需Node20以调用SeeCode。生成视频另需FFmpeg、Chromium、中文字体及video配置；完整命令见 [统一流程](references/unified-workflow.md)。

新版本已实际运行：原创文本→原生图解/纸艺HTML；原创口播稿→中文TTS/动画MP4；动画视频→真实抽帧/Whisper转写→宿主理解后重建HTML。HTML保留无控件循环与减弱动态。具体范围与未完成的听感审阅见 VALIDATION.md。

## 推荐一次装齐16项

装齐后，AI可以围绕同一条口播组合关系图、纸艺、手绘、角色动作、数字图表和镜头语言；后续做不同题材时直接复用这套完整工具库。默认鼓励AI逐项研究、积极尝试并尽可能全部调用，按内容分工协作，让每个合适的技能真正参与制作。

可以把下面整段复制给有终端能力的AI：

> 请使用这个统一制作Skill。我授权从锁定官方仓库完整安装16个技能和必要本地依赖，沿用已有KSF_HOME缓存，安装过且校验一致的来源/模型不重复下载。我知道首次源码下载约1.19GB、含Git缓存约2.39GB，依赖/模型/素材另计，预留至少10GB磁盘。请逐项阅读、积极试用，在内容合适时充分组合这些技能：给视频时先理解画面与讲解；给口播稿时制作带真实旁白的动画；给普通文字时默认生成原生HTML。先形成共用内容计划，做小样并检查真实画面，听审后再称口播成品；保留原声剪辑能力。HTML不显示播放、暂停或进度控件。付费云调用或私人原视频/稿件外发，先说明实际需要并取得相应授权；已有明确授权无需反复询问。请报告每项实际用途及未用原因。

已有完整安装授权后直接执行，不用每个仓库再问一次。每个工具的用途、组合建议和使用记录要求见`references/full16-use-policy.md`。

## 首次使用

```bash
# Python3.10+、Git；约2.4GB源缓存空间，依赖/浏览器/模型另计
export KSF_HOME="$HOME/.koubo-skill-fusion"
bash install.sh
python3 koubo.py sources verify
python3 koubo.py engine list
python3 koubo.py engine guide seecode
python3 koubo.py engine prepare seecode
```

`install.sh`从16个官方GitHub仓库下载锁定提交的完整快照，包含技能文档、子目录、代码、示例、素材与许可证。不是只取SKILL.md，不是只有仓库链接，不克隆全部Git历史。生产入口先验证全16；缺失时自动安装，失败立即停止；源码被改过则保留改动并报错，不强行覆盖。断网复用完整缓存：`KSF_OFFLINE=1 python3 koubo.py …`。

建议预留10GB以上空闲磁盘用于源码、依赖与临时文件；视频/ASR模型另计。验证平台是Debian13/Node20，Hypit单独使用Node22，Tinycharts/Anima需要Bun。渲染使用FFmpeg、Chromium、中文字体；安装这些系统依赖见`references/full16-quickstart.md`。机器只需保存全部源码，实际渲染串行或小并发，避免把16套引擎同时加载。

## 使用范围

- 13条视频路径具有实际渲染证据（Anidoodle包含此前同一pin的五类模板验证）；只证明各项列出的样段，不代表整个仓库每个效果均验收。
- Anatomy原生输出静态结构图；Tinycharts已测HTML及状态PNG；Kid Papercraft是生日纸艺提示词模块，没有自带视频引擎。
- 来源、版本、体积、实际验证范围见`FULL16-REPORT.md`、`upstreams.lock.json`、`capabilities.json`。
- 源码始终与可写runtime/项目分开；依赖准备只在选用该工具时进行。部分平台兼容补丁仅落runtime并留记录。
- Tinycharts/Talkcraft存在非商业许可，Hypit有托管限制；下载不改变这些条件。包中不转售它们的源码，安装时保留原许可证。

## 单纯口播怎么加工

先探测并查看原视频，提取逐词时间与静音，保守删除确有证据的空白/重录，保留限定与原声。逐项寻找全部16项的使用机会，积极组合：对比用排版，步骤用白板，筛选用纸艺物件，实践用角色动作，真实数据用图表，结构与运动用3D。内容有多种适用场景时，主动调用多种技能；暂不适合的项目写明原因，并在后续合适题材中主动推荐。

`plan-video`把原句、剪后时点、主对象、前后变化和验收条件绑定起来；`engine run`记录真正执行的原生入口；`normalize`统一插图尺寸/帧率并生成待审记录；宿主看真实帧后填写review；`compose`只接受已审镜头，保留人物/字幕并检查音轨。具体命令、原生输入格式见快速开始。

旧2.0的五类Anidoodle原创模板仍可通过`director`使用；它们不是五套第三方引擎。历史报告明确保留为历史证据，不能冒充本次全16实跑。未验证的云端生成和数字人能力不会标为已验收；本版新增Simon Edge-TTS实际中文旁白样例。
