"""Fetch every required upstream before any video work. Complete pinned Git snapshots.

Source readiness is separate from engine dependency readiness and visual acceptance.
No shell command strings, credentials, or global skill-directory changes.
"""
import argparse, concurrent.futures, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
IDS={'anidoodle','remotion-skills','seecode','anatomy','anima-edu','machine','teardown','tinycharts','shotcraft','talkcraft','vox-director','kid-papercraft','stickman','sweety','simon-skills','hypit'}
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def write(p,v):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_suffix(p.suffix+'.tmp');tmp.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n');tmp.replace(p)
def home_path(value=None):return Path(value or os.environ.get('KSF_HOME',str(Path.home()/'.koubo-skill-fusion'))).expanduser().resolve()
def load_lock(file=None):
 p=Path(file or ROOT/'upstreams.lock.json');d=read(p);es=d.get('engines',[])
 if d.get('schema')!='koubo-upstreams/3' or len(es)!=16 or {e.get('id') for e in es}!=IDS:raise ValueError('The full16 lock must contain exactly the required 16 upstreams')
 for e in es:
  if not re.fullmatch(r'[0-9a-f]{40}',e.get('commit','')) or not re.fullmatch(r'https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+',e.get('repository','')):raise ValueError('Invalid immutable GitHub source '+str(e.get('id')))
 return d

def run(args,cwd=None,timeout=240,capture=True):
 env=os.environ.copy();env['GIT_TERMINAL_PROMPT']='0';env['GIT_LFS_SKIP_SMUDGE']='1'
 p=subprocess.run(args,cwd=cwd,env=env,timeout=timeout,stdout=subprocess.PIPE if capture else None,stderr=subprocess.PIPE if capture else None,text=True)
 if p.returncode:raise RuntimeError(' '.join(map(str,args[:4]))+': '+(p.stderr or '')[-1600:])
 return p.stdout.strip() if capture else ''
def tracked(repo):return [p for p in run(['git','ls-files','-z'],repo).split('\0') if p]
def check_one(e,base):
 p=base/'full16/sources'/e['id'];problems=[]
 if not (p/'.git').is_dir():return [e['id']+': checkout missing']
 try:
  if run(['git','rev-parse','HEAD'],p)!=e['commit']:problems.append(e['id']+': wrong commit')
  if run(['git','remote','get-url','origin'],p).removesuffix('.git')!=e['repository']:problems.append(e['id']+': wrong source')
  status=run(['git','status','--porcelain','--untracked-files=no'],p)
  if status:problems.append(e['id']+': modified or missing tracked source '+status[:300])
  # A pointer is not the promised media asset. Links are preserved as upstream metadata.
  for f in tracked(p):
   q=p/f
   if not q.is_symlink() and q.is_file() and q.stat().st_size<1024:
    with q.open('rb') as stream:prefix=stream.read(80)
    if prefix.startswith(b'version https://git-lfs.github.com/spec/v1'):problems.append(e['id']+': unresolved LFS '+f)
 except (OSError,RuntimeError,subprocess.TimeoutExpired) as exc:problems.append(e['id']+': '+str(exc))
 return problems

def inventory(e,base):
 p=base/'full16/sources'/e['id'];size=0;files=[];links=[];skills=[]
 for f in tracked(p):
  q=p/f
  if q.is_symlink():links.append({'path':f,'target':os.readlink(q)});size+=len(os.readlink(q).encode())
  elif q.is_file():size+=q.stat().st_size;files.append(f)
  if f.endswith('SKILL.md'):skills.append(f)
 disk=sum(q.lstat().st_size for q in p.rglob('*') if q.is_file() and not q.is_symlink())
 return {'id':e['id'],'commit':e['commit'],'repository':e['repository'],'source':str(p),'tracked_bytes':size,'checkout_bytes_including_git':disk,'file_count':len(files),'skill_documents':skills,'symlinks':links,'state':'source-complete','runtime_state':'not implied by source download','kind':e['kind']}

def fetch_one(e,base):
 final=base/'full16/sources'/e['id'];final.parent.mkdir(parents=True,exist_ok=True)
 if final.exists():
  errors=check_one(e,base)
  if errors:raise ValueError('; '.join(errors)+'. Existing work was preserved; restore it or choose another KSF_HOME.')
  print('SOURCE OK '+e['id'],flush=True);return inventory(e,base)
 stage=base/'full16/staging'/(e['id']+'-'+e['commit'][:12]);stage.parent.mkdir(parents=True,exist_ok=True)
 if stage.exists():
  if not (stage/'.git').is_dir():raise ValueError('Unrecognized staging path; preserved: '+str(stage))
  origin=run(['git','remote','get-url','origin'],stage)
  if origin!=e['repository']:raise ValueError('Unrecognized staging origin; preserved')
 else:
  stage.mkdir();run(['git','init','-q',str(stage)]);run(['git','remote','add','origin',e['repository']],stage)
 print('DOWNLOAD '+e['id']+' '+e['commit'],flush=True)
 last=None
 for attempt in range(3):
  try:run(['git','fetch','--depth','1','origin',e['commit']],stage,timeout=600);last=None;break
  except (RuntimeError,subprocess.TimeoutExpired) as exc:last=exc;time.sleep(1+attempt*2)
 if last:raise last
 run(['git','checkout','--detach','--force',e['commit']],stage)
 if (stage/'.gitmodules').exists():run(['git','submodule','update','--init','--recursive','--depth','1'],stage,timeout=600)
 lfs=[]
 for f in tracked(stage):
  p=stage/f
  if p.is_file() and not p.is_symlink() and p.stat().st_size<1024:
   with p.open('rb') as stream:prefix=stream.read(80)
   if prefix.startswith(b'version https://git-lfs.github.com/spec/v1'):lfs.append(f)
 if lfs:
  run(['git','lfs','version']);run(['git','lfs','install','--local'],stage);run(['git','lfs','pull'],stage,timeout=1800)
 stage.rename(final)
 errors=check_one(e,base)
 if errors:raise ValueError('; '.join(errors))
 record=inventory(e,base);write(base/'full16/receipts'/(e['id']+'.json'),record);print('COMPLETE '+e['id']+' '+str(record['tracked_bytes'])+' bytes',flush=True);return record

def verify(home=None,lockfile=None,raise_error=True):
 base=home_path(home);lock=load_lock(lockfile);errors=[]
 for e in lock['engines']:errors.extend(check_one(e,base))
 result={'source_ready':not errors,'required':16,'errors':errors,'home':str(base),'scope':'All pinned source snapshots. Not all runtimes/providers or visual output.'}
 if errors and raise_error:raise ValueError('FULL16 NOT READY. Video processing blocked.\n'+'\n'.join(errors))
 return result

def ensure_sources(home=None,lockfile=None,offline=False,jobs=2):
 base=home_path(home);lock=load_lock(lockfile)
 if offline:return verify(base,lockfile)
 if not shutil.which('git'):raise ValueError('git is required before full16 setup')
 # No engine may begin while a partial set is downloading.
 lockdir=base/'full16/install.lock';lockdir.parent.mkdir(parents=True,exist_ok=True)
 try:lockdir.mkdir()
 except FileExistsError:raise ValueError('Another full16 install is running (or was interrupted). Inspect '+str(lockdir)+' before removing the lock.')
 try:
  records=[];errors=[]
  with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(jobs,4))) as pool:
   futures={pool.submit(fetch_one,e,base):e['id'] for e in lock['engines']}
   for f in concurrent.futures.as_completed(futures):
    try:records.append(f.result())
    except Exception as exc:errors.append(futures[f]+': '+str(exc))
  if errors:raise ValueError('Full16 installation incomplete. No video work started.\n'+'\n'.join(errors))
  result=verify(base,lockfile);write(base/'full16/catalog.json',{'schema':'koubo-source-catalog/3','source_ready':True,'records':sorted(records,key=lambda e:e['id']),'source_bytes':sum(e['tracked_bytes'] for e in records),'checkout_bytes_including_git':sum(e['checkout_bytes_including_git'] for e in records)})
  return result
 finally:lockdir.rmdir()

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('operation',choices=['install','verify','catalog']);p.add_argument('--home',type=Path);p.add_argument('--offline',action='store_true');p.add_argument('--jobs',type=int,default=2);a=p.parse_args()
 if a.operation=='install':r=ensure_sources(a.home,offline=a.offline,jobs=a.jobs)
 elif a.operation=='verify':r=verify(a.home)
 else:
  verify(a.home);r=read(home_path(a.home)/'full16/catalog.json')
 print(json.dumps(r,ensure_ascii=False,indent=2))
if __name__=='__main__':
 try:main()
 except (ValueError,RuntimeError,OSError,subprocess.TimeoutExpired) as e:sys.exit('FAIL: '+str(e))
