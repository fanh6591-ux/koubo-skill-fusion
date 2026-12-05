#!/usr/bin/env python3
"""Collect completed unit results and source-tree cleanliness, without changes."""
import pathlib,subprocess,json
root=pathlib.Path('/root/koubo-full16/spatial-tests');out=root/'evidence';out.mkdir(exist_ok=True)
units=['install','anatomy','teardown','machine','revised','check','machine-final','overwrite']
report={}
for unit in units:
 full='workspace-AQDJgX-spatial-'+unit
 r=subprocess.run(['systemctl','show',full,'-p','ActiveState','-p','SubState','-p','Result','-p','ExecMainStatus','-p','MemoryPeak','-p','CPUUsageNSec','-p','ExecMainStartTimestamp','-p','ExecMainExitTimestamp'],text=True,capture_output=True,check=True)
 report[full]=dict(line.split('=',1) for line in r.stdout.splitlines() if '=' in line)
(out/'systemd-results.json').write_text(json.dumps(report,indent=2))
clean={}
for name in ['machine','teardown','anatomy']:
 src=pathlib.Path('/root/koubo-full16/cache/full16/sources')/name
 clean[name]={'commit':subprocess.check_output(['git','-C',str(src),'rev-parse','HEAD'],text=True).strip(),'porcelain':subprocess.check_output(['git','-C',str(src),'status','--porcelain'],text=True)}
(out/'source-cleanliness.json').write_text(json.dumps(clean,indent=2))
(out/'native-page-check.log').write_text(subprocess.check_output(['journalctl','-u','workspace-AQDJgX-spatial-check','--no-pager'],text=True))
print(json.dumps(report,indent=2))
