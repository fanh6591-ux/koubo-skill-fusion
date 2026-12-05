# koubo-skill-fusion 运行环境。每个终端会话先执行：  source <skill>/scripts/ksf_env.sh
# 所有引擎、运行时、浏览器都装在 $KSF_HOME（默认 ~/.koubo-skill-fusion），不放 ~/Library/Caches（会被系统清掉）。

export KSF_SKILL="${KSF_SKILL:-$(cd "$(dirname "${BASH_SOURCE[0]:-${(%):-%x}}")/.." && pwd)}"
export KSF_HOME="${KSF_HOME:-$HOME/.koubo-skill-fusion}"
export KSF_ENGINES="$KSF_HOME/engines"
export KSF_RUNTIME="$KSF_HOME/runtime"
export PLAYWRIGHT_BROWSERS_PATH="$KSF_HOME/browsers"
export PLAYWRIGHT_FROM="$KSF_RUNTIME/playwright/package.json"      # quote_shot.mjs / step_capture.mjs 从这里加载 playwright
export ANATOMY_KIT="$KSF_ENGINES/anatomy"
export ANIDOODLE_ENGINE="$KSF_ENGINES/anidoodle/skills/anidoodle/engine"
export SEECODE_JS="$KSF_ENGINES/seecode/skills/seecode/scripts/seecode.mjs"
export ANIMA_FONT="${ANIMA_FONT:-/Library/Fonts/Arial Unicode.ttf}"  # Anima 画中文要一个含中文的 TTF
export KSF_OUT="${KSF_OUT:-$HOME/Movies}"                            # 成片直接放这里的顶层

# 一个 chrome-headless-shell：Remotion 用 --browser-executable，quote_shot/step_capture 用 CHROME_PATH
_ksf_chrome="$(find "$PLAYWRIGHT_BROWSERS_PATH" -maxdepth 3 -type f -name chrome-headless-shell 2>/dev/null | sort | tail -1 || true)"
export KSF_CHROME="${KSF_CHROME:-$_ksf_chrome}"
export CHROME_PATH="${CHROME_PATH:-$KSF_CHROME}"
unset _ksf_chrome

SC() { node "$SEECODE_JS" "$@"; }   # seecode 命令
