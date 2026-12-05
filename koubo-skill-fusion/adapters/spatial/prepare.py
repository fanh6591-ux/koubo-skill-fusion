#!/usr/bin/env python3
"""Prepare isolated pinned runtimes. Never edits the source cache."""
import argparse, pathlib, subprocess, json, os, difflib
PINS={'machine':'e0bd066ac5beaf48512935de2fc0f0e55636853a','teardown':'a91262ac1109051e014662d42ecb0b7bc1f113b1','anatomy':'1482e8469b0a9e0d8cc18ea2740a01423d29ae80'}
p=argparse.ArgumentParser();p.add_argument('--sources',type=pathlib.Path,required=True);p.add_argument('--runtime',type=pathlib.Path,required=True);a=p.parse_args()
a.runtime=a.runtime.resolve();a.runtime.mkdir(parents=True,exist_ok=True)
def run(cmd,**kw):subprocess.run(list(map(str,cmd)),check=True,**kw)
def patch(file,old,new):
 s=file.read_text()
 if new in s:return
 if old not in s:raise RuntimeError('patch mismatch: '+str(file))
 t=s.replace(old,new,1);file.write_text(t)
 diff=''.join(difflib.unified_diff(s.splitlines(True),t.splitlines(True),fromfile=str(file.relative_to(a.runtime)),tofile=str(file.relative_to(a.runtime))))
 with (a.runtime/'compatibility.patch').open('a') as f:f.write(diff)
for engine,pin in PINS.items():
 src=(a.sources/engine).resolve();dst=a.runtime/engine
 head=subprocess.check_output(['git','-C',str(src),'rev-parse','HEAD'],text=True).strip()
 if head!=pin:raise RuntimeError(f'{engine}: expected {pin}, got {head}')
 if not dst.exists():
  run(['git','clone','--shared','--no-checkout',src,dst]);run(['git','-C',dst,'checkout','--detach',pin])
 if engine=='machine':
  patch(dst/'scripts/lib/browser.mjs',"else if (process.platform === 'linux') args.push('--use-angle=vulkan', '--enable-features=Vulkan')", "else if (process.platform === 'linux') args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage')")
  patch(dst/'scripts/lib/browser.mjs','{ headless: true, args }','{ headless: true, executablePath: process.env.CHROMIUM || undefined, args }')
  run(['npm','install','--save-dev','--save-exact','playwright@1.58.2','three@0.170.0','--no-audit','--no-fund'],cwd=dst,env={**os.environ,'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD':'1'})
 elif engine=='teardown':
  patch(dst/'paths.mjs',"export const CHROMIUM_ARGS = [", "export const CHROMIUM_ARGS = [\n  ...(process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage'] : []),")
  run(['npm','ci','--no-audit','--no-fund'],cwd=dst,env={**os.environ,'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD':'1'})
manifest={'pins':PINS,'node':subprocess.check_output(['node','--version'],text=True).strip(),'chromium':subprocess.check_output(['chromium','--version'],text=True).strip(),'ffmpeg':subprocess.check_output(['ffmpeg','-version'],text=True).splitlines()[0],'runtime':str(a.runtime)}
(a.runtime/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print(json.dumps(manifest,ensure_ascii=False,indent=2))
