#!/usr/bin/env python3
"""Prepare dependencies in a detached worktree, leaving locked source tracked files unchanged.
Main full16 bootstrap supplies/downloads --source before invoking this script.
"""
import argparse,pathlib,subprocess,json,sys,os
p=argparse.ArgumentParser();p.add_argument('--engine',choices=['stickman','vox-director','sweety','simon-skills'],required=True);p.add_argument('--source',required=True,type=pathlib.Path);p.add_argument('--runtime',required=True,type=pathlib.Path);a=p.parse_args();s=a.source.resolve();r=a.runtime.resolve();r.mkdir(parents=True,exist_ok=True);w=r/'source'
lock={'stickman':'f59453689af24255aa5989151fc9ab83f4d6357c','vox-director':'6a85a7c341610442a6a5b1885e6e0217ab82a11f','sweety':'0d0187c93db8fab0cc772d39da6c4ab8d845646c','simon-skills':'cc2b45da836db0fa78b77357f96faafcaad19c16'}
def run(args):subprocess.run([str(x) for x in args],check=True,stdout=sys.stderr)
def get(args):return subprocess.check_output([str(x) for x in args],text=True).strip()
if not s.exists():raise SystemExit('Pinned source is absent: call full16 bootstrap ensure/download first; do not claim installed.')
if get(['git','-C',s,'rev-parse','HEAD'])!=lock[a.engine]:raise SystemExit('Unexpected source commit; refresh the explicit engine lock before adapting.')
if not w.exists():run(['git','-C',s,'worktree','add','--detach',w,lock[a.engine]])
if get(['git','-C',w,'rev-parse','HEAD'])!=lock[a.engine]:raise SystemExit('Runtime worktree pin differs.')
venv=r/'venv';run([sys.executable,'-m','venv',venv]);py=venv/'bin/python';pip=venv/'bin/pip'
if a.engine=='sweety':run([pip,'install','-r',w/'skills/sweety-handdraw-video/scripts/requirements.txt'])
elif a.engine in ['vox-director','stickman']:run([pip,'install','Pillow>=10,<12','fonttools>=4.38,<5'])
if a.engine in ['stickman','simon-skills']:
 pkg=w/('skills/directing-stickman-videos' if a.engine=='stickman' else 'skills/whiteboard-video');run(['npm','--prefix',pkg,'install','--no-audit','--no-fund'])
if a.engine=='stickman':
 font=r/'NotoSansCJK-Regular.otf';run([py,'-c',"from fontTools.ttLib import TTFont;import sys;TTFont('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',fontNumber=0).save(sys.argv[1])",font])
# FFmpeg and Noto system prerequisites are explicit; install via host bootstrap, never silently mask absence.
for program in ['ffmpeg','ffprobe','node']:run([program,'-version' if program.startswith('ff') else '--version'])
status=get(['git','-C',s,'status','--porcelain','--untracked-files=no'])
if status:raise SystemExit('Locked source tracked files changed: '+status)
receipt={'engine':a.engine,'pin':lock[a.engine],'source':str(s),'runtime_source':str(w),'python':str(py),'system_dependencies':['ffmpeg','ffprobe','node>=20','npm','python3-venv','fonts-noto-cjk'],'tracked_source_pristine':True,'scope':'Dependency setup only; render evidence is separate'}
(r/'setup.json').write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt))
