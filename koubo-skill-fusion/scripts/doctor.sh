#!/usr/bin/env bash
# 体检：  bash doctor.sh           检查工具、引擎版本、运行时、浏览器、字体
#         bash doctor.sh --smoke   另外把每种引擎真的跑一遍（用 assets/examples/guochan-moxing 的源码），产物在 $KSF_HOME/smoke
set -uo pipefail
source "$(cd "$(dirname "$0")" && pwd)/ksf_env.sh"
ok=0; bad=0
pass() { printf '  \033[32m✓\033[0m %s\n' "$*"; ok=$((ok+1)); }
fail() { printf '  \033[31m✗\033[0m %s\n' "$*"; bad=$((bad+1)); }
chk() { if eval "$2" >/dev/null 2>&1; then pass "$1"; else fail "$1  ← $3"; fi; }

echo "工具"
for t in git node bun ffmpeg ffprobe python3; do chk "$t" "command -v $t" "brew install $t（bun: curl -fsSL https://bun.sh/install | bash）"; done
echo "引擎（$KSF_ENGINES）"
while IFS='|' read -r name url sha links; do
  name="$(echo "$name" | xargs)"; sha="$(echo "$sha" | xargs)"; [[ -z "$name" || "$name" == \#* ]] && continue
  chk "$name @ $sha" "[[ \"\$(git -C '$KSF_ENGINES/$name' rev-parse --short=7 HEAD)\" == '${sha:0:7}' ]]" "重跑 install.sh"
done < "$KSF_SKILL/engines.lock"
echo "运行时与浏览器"
chk "Remotion 运行时" "[[ -d '$KSF_RUNTIME/remotion/node_modules/@remotion/cli' ]]" "重跑 install.sh"
chk "Playwright 运行时" "[[ -d '$KSF_RUNTIME/playwright/node_modules/playwright' ]]" "重跑 install.sh"
chk "Anima 运行时" "[[ -d '$KSF_RUNTIME/anima/node_modules/@redwilly/anima' ]]" "重跑 install.sh"
chk "anidoodle 依赖" "[[ -d '$ANIDOODLE_ENGINE/node_modules/esbuild' ]]" "重跑 install.sh"
chk "无头 Chrome（$KSF_CHROME）" "[[ -x '$KSF_CHROME' ]]" "重跑 install.sh（浏览器装在 $PLAYWRIGHT_BROWSERS_PATH，不怕系统清缓存）"
chk "中文字体 ANIMA_FONT" "[[ -f '$ANIMA_FONT' ]]" "设 ANIMA_FONT 为任一含中文的 .ttf"
chk "系统中文字体（PingFang SC / Hiragino Sans GB）" "ls '/System/Library/Fonts/Hiragino Sans GB.ttc' || fc-list | grep -qi pingfang" "画布与网页镜头的字体栈是 PingFang SC → Hiragino Sans GB；非 macOS 请改成本机中文字体"

if [[ "${1:-}" == "--smoke" ]]; then
  X="$KSF_SKILL/assets/examples/guochan-moxing"; S="$KSF_HOME/smoke"; rm -rf "$S"; mkdir -p "$S"
  echo "实跑（产物：$S）"
  # 1 anidoodle 画布镜头
  W="$S/anidoodle"; mkdir -p "$W"
  (cd "$ANIDOODLE_ENGINE" && find . -mindepth 1 -maxdepth 1 ! -name node_modules -exec cp -cR {} "$W/" \; 2>/dev/null || find . -mindepth 1 -maxdepth 1 ! -name node_modules -exec cp -R {} "$W/" \;)
  ln -sfn "$ANIDOODLE_ENGINE/node_modules" "$W/node_modules"
  cp "$KSF_SKILL/assets/papercraft-kit.ts" "$X/anidoodle/gcHook.ts" "$W/src/canvas-core/"
  printf 'import { gcHook } from "../canvas-core/gcHook";\nimport { mountFilm } from "./page";\nmountFilm(gcHook);\n' > "$W/src/hosts/page-gcHook.ts"
  chk "anidoodle 纸拼贴出帧" "cd '$W' && node tools/still.mjs gcHook --frames 300 && ls out/still-gcHook-300.png" "看 $W 里 still.mjs 的报错"
  # 2 Remotion 镜头
  R="$S/rm"; mkdir -p "$R/src" "$R/public"; cp "$X"/remotion/*.tsx "$R/src/"; ln -sfn "$KSF_RUNTIME/remotion/node_modules" "$R/node_modules"
  ffmpeg -v error -y -f lavfi -i color=c=white:s=1800x1040 -frames:v 1 "$R/public/cac-art20.png"
  chk "Remotion 打包" "cd '$R' && npx remotion bundle src/index.tsx --out-dir build" "看 npx remotion bundle 报错"
  chk "Remotion 出帧（火柴人）" "cd '$R' && npx remotion still build S6 s6.png --frame=280 --browser-executable '$KSF_CHROME' && ls s6.png" "检查 KSF_CHROME"
  # 3 Anima
  A="$S/anima"; mkdir -p "$A"; cp "$X/anima/scene.ts" "$A/"; cp "$KSF_RUNTIME/anima/package.json" "$A/"; ln -sfn "$KSF_RUNTIME/anima/node_modules" "$A/node_modules"
  chk "Anima 教学动画渲染" "cd '$A' && bun --bun node_modules/@redwilly/anima/dist/cli/index.js render scene.ts -s Drift -o s12.mp4 && ls s12.mp4" "看 bun 报错"
  # 4 seecode
  C="$S/seecode"; mkdir -p "$C"; cp "$X/seecode/lanes.json" "$C/"
  chk "seecode 泳道图导出" "cd '$C' && node '$SEECODE_JS' render lanes.json && node '$SEECODE_JS' export lanes.html --formats png && ls lanes.png" "看 seecode 报错"
  # 5 anatomy + 逐帧截图
  N="$S/anatomy"; mkdir -p "$N"; cp "$X/anatomy/build.mjs" "$N/"
  chk "anatomy 页面生成" "cd '$N' && node build.mjs && ls balance.html" "检查 ANATOMY_KIT"
  chk "逐帧截图 step_capture" "cd '$N' && node '$KSF_SKILL/scripts/step_capture.mjs' balance.html frames 0.2 && ls frames/0005.png" "检查 Playwright 运行时 / CHROME_PATH"
  # 6 网页标黄截图（需要联网）
  printf '[{"name":"example","url":"https://example.com/","find":"documentation examples","mark":"documentation examples","pad":40,"h":300}]' > "$S/jobs.json"
  chk "权威网页标黄截图 quote_shot（联网）" "cd '$S' && node '$KSF_SKILL/scripts/quote_shot.mjs' pages jobs.json | grep -q '^ok'" "联网后重试；个别站点拦无头浏览器属正常"
fi
echo; echo "通过 $ok 项，失败 $bad 项"; [[ $bad -eq 0 ]]
