#!/usr/bin/env bash
# Optional raw-video speech recognition runtime. No API key is required.
set -euo pipefail
KSF_ASR_ROOT="${KSF_HOME:-$HOME/.koubo-skill-fusion}/runtime/asr"
command -v python3 >/dev/null || { echo '需要 Python 3.9+'; exit 1; }
python3 -c 'import sys; assert sys.version_info >= (3, 9), "需要 Python 3.9+"'
if [[ ! -x "$KSF_ASR_ROOT/bin/python" ]]; then python3 -m venv "$KSF_ASR_ROOT"; fi
# faster-whisper 1.2.1 still calls metadata_errors; PyAV 19 removed it.
"$KSF_ASR_ROOT/bin/python" -m pip install 'faster-whisper==1.2.1' 'av>=11,<19'
"$KSF_ASR_ROOT/bin/python" -m pip freeze > "$KSF_ASR_ROOT/installed-versions.txt"
echo "ASR Python: $KSF_ASR_ROOT/bin/python"
echo '首次转写会下载模型；默认 CPU int8 / small，可改 --model large-v3。'
