#!/usr/bin/env bash
# 新建一条口播的工作区：  bash new_project.sh "<视频标题>"
# 建在 $KSF_OUT/<标题>/（默认 ~/Movies/<标题>/），只有一层，成片最后复制到 ~/Movies/<标题>.mp4。
#   master/     主合成（Remotion 模板，已接好运行时）
#   shots/rm/   Remotion 镜头（急推截图、火柴人、对比卡、清单卡）
#   shots/anima Anima 教学动画
#   anidoodle/  纸拼贴 / 纸艺定格 / 木刻等画布镜头（anidoodle 引擎副本，已放好 papercraft-kit.ts）
#   sources/    权威资料截图与来源清单
set -euo pipefail
[[ $# -ge 1 ]] || { echo "用法：bash new_project.sh \"<视频标题>\""; exit 1; }
source "$(cd "$(dirname "$0")" && pwd)/ksf_env.sh"
[[ -d "$KSF_RUNTIME/remotion/node_modules" ]] || { echo "还没安装：先跑 bash \"$KSF_SKILL/install.sh\""; exit 1; }
D="$KSF_OUT/$1"; mkdir -p "$D"/{master/public,master/src,shots/rm/src,shots/rm/public,shots/anima,sources/pages}

# master
cp -n "$KSF_SKILL/assets/master/src/index.tsx" "$D/master/src/"
[[ -f "$D/master/spec.src.json" ]] || cp "$KSF_SKILL/assets/master/spec.capwise.example.json" "$D/master/spec.src.json"
[[ -f "$D/master/src/captions.json" ]] || echo '{"captions":[]}' > "$D/master/src/captions.json"
ln -sfn "$KSF_RUNTIME/remotion/node_modules" "$D/master/node_modules"
ln -sfn "$KSF_RUNTIME/remotion/node_modules" "$D/shots/rm/node_modules"
# anima
[[ -f "$D/shots/anima/package.json" ]] || cp "$KSF_RUNTIME/anima/package.json" "$D/shots/anima/"
ln -sfn "$KSF_RUNTIME/anima/node_modules" "$D/shots/anima/node_modules"
# anidoodle: an APFS clone of the engine (no extra disk), shared node_modules
if [[ ! -d "$D/anidoodle/src" ]]; then
  mkdir -p "$D/anidoodle"
  (cd "$ANIDOODLE_ENGINE" && find . -mindepth 1 -maxdepth 1 ! -name node_modules -exec cp -cR {} "$D/anidoodle/" \; 2>/dev/null || find . -mindepth 1 -maxdepth 1 ! -name node_modules -exec cp -R {} "$D/anidoodle/" \;)
  ln -sfn "$ANIDOODLE_ENGINE/node_modules" "$D/anidoodle/node_modules"
fi
cp "$KSF_SKILL/assets/papercraft-kit.ts" "$D/anidoodle/src/canvas-core/papercraft-kit.ts"

cat > "$D/工作区说明.md" <<MD
# $1 · 工作区
每个终端先：\`source "$KSF_SKILL/scripts/ksf_env.sh"\`

- 主合成：\`cd master && python3 "$KSF_SKILL/scripts/capwise_prep.py" <工程.cap> <导出.mp4> spec.src.json .\`
  然后 \`npx remotion bundle src/index.tsx --out-dir build\` → \`npx remotion still build Main check/x.png --frame=N --browser-executable "\$KSF_CHROME"\`
  → \`npx remotion render build Main out/成片.mp4 --concurrency=8 --browser-executable "\$KSF_CHROME"\`
- 画布镜头：在 anidoodle/src/canvas-core/<名>.ts 写 film，src/hosts/page-<名>.ts 写 mountFilm，
  \`cd anidoodle && node tools/still.mjs <名> --frames 30,200 --sheet out/s.png\` → \`node tools/render.mjs <名>\`
- Anima：\`cd shots/anima && bun --bun node_modules/@redwilly/anima/dist/cli/index.js render scene.ts -s <类> -o ../sN.mp4\`
- 交付：\`cp -c master/out/成片.mp4 "$KSF_OUT/$1.mp4"\`
MD
echo "工作区：$D"
