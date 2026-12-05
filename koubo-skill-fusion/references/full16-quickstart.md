# 完整下载、原生调用与口播加工

验证平台：Linux Debian13，Python3.13，Node20.19.2，Bun1.4.5，FFmpeg7。Hypit依赖由独立Node22.22.0/pnpm10.33.0安装，不替换系统Node。其它OS未实跑。

系统需要Git、Python3.10+、Node20+/npm、FFmpeg/ffprobe、Chromium、Noto CJK；三维适配还需Pillow；Python venv模块不能缺失。Debian可用`apt-get install git git-lfs python3 python3-venv python3-pil ffmpeg chromium fonts-noto-cjk`；Node/Bun按其官方发行安装。准备后执行：

```bash
export KSF_HOME="$HOME/.koubo-skill-fusion"
export KSF_CHROME="/usr/bin/chromium"
python3 koubo.py setup
python3 koubo.py sources verify
python3 koubo.py engine guide seecode
python3 koubo.py engine prepare seecode
```

`engine guide`列出完整仓库所有SKILL.md路径、pin、限制、原生入口。宿主读取适用说明后编写原生输入；列表不是已完成影片。setup/prepare不会自动调用付费生成。

例如SeeCode关系图：`examples/native-main/seecode.json`是原创输入。原生命令参数写成JSON字符串数组，避免shell转义：

```json
["render", "/absolute/project/relation.json"]
```

```bash
python3 koubo.py engine run seecode --entry main --cwd /absolute/project --args-json render-args.json
# export-args.json: ["export","/absolute/project/relation.html","--formats","mp4,png","--duration","5","--fps","30","--scale","2"]
python3 koubo.py engine run seecode --entry main --cwd /absolute/project --args-json export-args.json --receipt native-run.json --output /absolute/project/relation.mp4
```

每次选择新output。原生入口可能自行覆盖其project工作文件，生产项目应放独立目录；统一入口指定--output/--receipt时拒绝已有目标。根用户容器的SeeCode/Tinycharts使用本地无沙箱Chromium包装器，仅对自己生成的工程使用，不拿来浏览陌生网页。

## 原生输入与入口

|ID|推荐入口|输入|
|---|---|---|
|anidoodle|scaffold/render，或director render|原生Canvas TS工程；本包五类scene合同|
|remotion-skills|main|Remotion React/TSX工程；技能文档是制作规范|
|seecode|main|原生关系图/流程图JSON→HTML→MP4/SVG/PNG|
|anatomy|native|调用iso-kit构建的HTML→PNG；不把PNG说成视频|
|anima-edu|main|Bun运行Scene子类TS；导入runtime的src/index.ts，避免双份Scene身份|
|machine|native|HTML定义Lab/film/时间函数，--input/--out/--fps/--seconds|
|teardown|native|含main.js的原生工程目录，纯SIM.render(t)|
|tinycharts|new/make/export|原生sheet.js+mmd+check.mjs；已测交互HTML和状态PNG|
|shotcraft|remotion|原创工程import上游模板组件；本次测DigitRoll，不宣称全部镜头已测|
|talkcraft|render-shots|原创工程import原生标题组件，shots.json分段渲染|
|vox-director|native|JSON图层/关键帧/图片/原声；调用真实motion.Layer|
|kid-papercraft|prompt|生日brief JSON；返回完整技能指令与填写任务，无视频API调用|
|stickman|native|上游B1项目JSON；含真实原声策略/字体，不能伪造用户批准|
|sweety|native|真实job工程与绘制/素材审查，原生build/render/verify|
|simon-skills|native|场景/beat/绘制操作JSON+原声音频；真实Scene DSL/rough.js|
|hypit|main|SVML/SVRUN+组件+runtime配置；本地HTML/FFmpeg可无云端账号|

空间三项适配详见`references/native-spatial.md`；叙事四项详见`references/native-story.md`。`engine run ID --entry native --args-json args.json`会自动注入已准备的source路径，用户参数不再加--source。需要复制输入中的媒体并修正路径；测试旁白不放可复用Skill包中。

## 一条口播的正式流程

```bash
python3 koubo.py analyze raw.mp4 --out analysis
# 宿主复核转写、静音和画面，写edit-plan.json
python3 koubo.py apply analysis edit-plan.json --master master --title '主题'
python3 koubo.py plan-video init --captions master/src/captions.json --out plan.json
# 宿主填写全部16项选型及镜头；每镜头用实际原文子串
python3 koubo.py plan-video validate plan.json --captions master/src/captions.json
# 依原生格式真实运行，保存native-run.json
python3 koubo.py plan-video normalize plan.json --shot boundary --receipt native-run.json --renders renders
# 实际看renders/*-frames/*.png，填写对应.review.json；不自动把pending改pass
python3 koubo.py plan-video gate plan.json --renders renders
python3 koubo.py compose plan.json --renders renders --master master --out final.mp4
```

ASR需要额外模型/依赖，参考scripts/install_asr.sh；已有逐词转写可传analyze --transcript。首次转写模型下载不包含在1.19GB源仓库体积里。人物与字幕区域当前合成预设为1080×1440，插图1000×900；其它画幅需宿主调整合成模板并复核。

`engine prepare`仅保证安装步骤成功和必要文件存在。完整视觉/音画验收在每次项目上进行；同一模块有多个技能或多种模板时，本次一个样例不代表其全部内容已验收。
