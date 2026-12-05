"""Compatibility entry: all16 first, then the Anidoodle runtime."""
import argparse,json,os,shutil
from pathlib import Path
from bootstrap_full16 import ensure_sources,home_path,write
from engine_full16 import prepare

def main():
 p=argparse.ArgumentParser();p.add_argument('--home',type=Path);p.add_argument('--download-browser',action='store_true');a=p.parse_args();base=home_path(a.home)
 ensure_sources(base,offline=os.environ.get('KSF_OFFLINE')=='1');work=prepare('anidoodle',base);chrome=os.environ.get('KSF_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
 if not chrome and a.download_browser:
  import subprocess
  subprocess.run(['npx','playwright-core','install','chromium'],cwd=work/'skills/anidoodle/engine',check=True)
  chrome=subprocess.check_output(['node','-e','process.stdout.write(require("playwright-core").chromium.executablePath())'],cwd=work/'skills/anidoodle/engine',text=True).strip()
 result={'engine':str(work/'skills/anidoodle/engine'),'chrome':chrome,'source_required':16,'render_test':'separate from installation'};write(base/'visual-runtime.json',result);print(json.dumps(result))
if __name__=='__main__':main()
