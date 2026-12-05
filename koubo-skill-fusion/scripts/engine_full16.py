"""Full16 source-aware native dispatcher. Source tree, runtime and projects are separate."""
import argparse,json,os,shutil,subprocess,sys,time
from pathlib import Path
from bootstrap_full16 import ROOT,home_path,load_lock,verify,read,write,run

def get_engine(ident):
 entries={e['id']:e for e in load_lock()['engines']}
 if ident not in entries:raise ValueError('Unknown engine '+ident)
 return entries[ident]
def runtime_tree(ident,home=None):
 base=home_path(home);verify(base);e=get_engine(ident);source=base/'full16/sources'/ident;work=base/'full16/runtime'/ident
 if not work.exists():
  work.parent.mkdir(parents=True,exist_ok=True);run(['git','worktree','add','--detach',str(work),e['commit']],source,timeout=300)
 elif run(['git','rev-parse','HEAD'],work)!=e['commit']:raise ValueError('Runtime has another pin; existing work preserved')
 return work

def recipes():return read(ROOT/'engine-recipes.json')['engines']
def prepare(ident,home=None):
 base=home_path(home);work=runtime_tree(ident,base);recipe=recipes()[ident];marker=base/'full16/runtime-receipts'/(ident+'.json')
 def expand(x):return x.replace('{package}',str(ROOT)).replace('{home}',str(base)).replace('{work}',str(work))
 signature=__import__('hashlib').sha256(json.dumps(recipe,sort_keys=True).encode()).hexdigest()
 if marker.is_file() and read(marker).get('recipe_sha256')==signature and all(Path(expand(x)).exists() for x in recipe.get('required_paths',[])):
  print('RUNTIME CACHED '+ident,flush=True);return work
 env=os.environ.copy();env['PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD']='1';env['PUPPETEER_SKIP_DOWNLOAD']='true';env['HOME']=str(Path.home())
 if ident=='simon-skills':env.pop('PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD',None)
 bun=shutil.which('bun') or str(Path.home()/'.bun/bin/bun')
 tools=base/'full16/toolchain';tools.mkdir(parents=True,exist_ok=True)
 if recipe.get('toolchain22'):
  if not (tools/'package.json').exists():write(tools/'package.json',{'name':'koubo-toolchain','private':True})
  node=tools/'node_modules/.bin/node'
  if not node.exists():subprocess.run(['npm','install','--save-exact','--no-audit','--no-fund','node@22.22.0','pnpm@10.33.0'],cwd=tools,check=True)
  env['PATH']=str(tools/'node_modules/.bin')+os.pathsep+env.get('PATH','')
 for step in recipe.get('setup',[]):
  cwd=work/step.get('cwd','.');cwd.mkdir(parents=True,exist_ok=True)
  if step.get('init_package') and not (cwd/'package.json').exists():write(cwd/'package.json',{'name':'koubo-native-runtime','private':True})
  args=[expand(x).replace('{bun}',bun) for x in step['argv']]
  print('PREPARE '+ident+': '+' '.join(args),flush=True);subprocess.run(args,cwd=cwd,env=env,check=True)
 # Replace the author's machine-specific dependency link in our writable worktree only.
 if ident=='talkcraft':
  link=work/'workbench/node_modules'
  if link.is_symlink():link.unlink()
  if not link.exists():link.symlink_to(work/'runtime/node_modules',target_is_directory=True)
 write(marker,{'id':ident,'commit':get_engine(ident)['commit'],'recipe_sha256':signature,'runtime':str(work),'installed_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'state':'dependencies-prepared','visual_state':'not implied by setup'})
 return work

def guide(ident,home=None):
 base=home_path(home);verify(base);e=get_engine(ident);source=base/'full16/sources'/ident
 files=[x for x in run(['git','ls-files','-z'],source).split('\0') if x.endswith('SKILL.md')]
 return {**e,'source':str(source),'skill_documents':[str(source/x) for x in files],'native_entries':recipes()[ident].get('entries',{}),'usage':'Read the applicable SKILL.md and format-specific references, author real input, then invoke native entry. Installation is not a completed video.'}

def input_hashes(args,target):
 from plan_video import sha
 result={}
 for x in args:
  try:
   p=Path(x);p=p if p.is_absolute() else target/p
   if p.is_file():result[str(p.resolve())]=sha(p)
  except OSError:pass
 return result

def execute(ident,entry,args,home=None,cwd=None,receipt=None,output=None):
 if receipt and (not output or Path(output).exists() or Path(receipt).exists()):raise ValueError('Receipt requires a new output path and a new receipt path')
 work=prepare(ident,home);recipe=recipes()[ident];config=recipe.get('entries',{}).get(entry)
 if config is None:raise ValueError('No native command named '+entry+' for '+ident+'; see engine guide. A prompt module is not a renderer.')
 argv=[]
 for value in config['argv']:
  argv.append(value.replace('{package}',str(ROOT)).replace('{home}',str(home_path(home))).replace('{work}',str(work)).replace('{tools}',str(home_path(home)/'full16/toolchain')).replace('{bun}',shutil.which('bun') or str(Path.home()/'.bun/bin/bun')))
 env=os.environ.copy();env['KSF_CHROME']=env.get('KSF_CHROME',shutil.which('chromium') or '');env['CHROME_PATH']=env['KSF_CHROME']
 # Root containers need a local browser wrapper; repository source remains immutable.
 if hasattr(os,'geteuid') and os.geteuid()==0 and env['KSF_CHROME']:
  import shlex
  wrapper=home_path(home)/'full16/chrome-container';wrapper.write_text('#!/bin/sh\nexec '+shlex.quote(env['KSF_CHROME'])+' --no-sandbox --disable-dev-shm-usage "$@"\n');wrapper.chmod(0o755);env['CHROME_PATH']=str(wrapper)
 env['SEECODE_CHROME']=env['CHROME_PATH'];env['CHROME']=env['CHROME_PATH']
 if ident in ('stickman','vox-director','sweety','simon-skills'):
  env['PATH']=str(home_path(home)/'full16/story-runtime'/ident/'venv/bin')+os.pathsep+env.get('PATH','')
  env['STICKMAN_FONT']=str(home_path(home)/'full16/story-runtime/stickman/NotoSansCJK-Regular.otf')
 if recipe.get('toolchain22'):env['PATH']=str(home_path(home)/'full16/toolchain/node_modules/.bin')+os.pathsep+env.get('PATH','')
 target=Path(cwd).resolve() if cwd else work/config.get('cwd','.')
 if not target.is_dir():raise ValueError('Working project folder missing')
 print(json.dumps({'engine':ident,'native_entry':entry,'argv':argv+args,'cwd':str(target)},ensure_ascii=False),flush=True)
 inputs=input_hashes(args,target)
 code=subprocess.call(argv+args,cwd=target,env=env)
 if receipt and code==0:
  from plan_video import sha
  path=Path(output).resolve()
  if not path.is_file():raise ValueError('Native command succeeded but expected output is missing')
  write(receipt,{'schema':'koubo-native-run/3','engine':ident,'commit':get_engine(ident)['commit'],'entry':entry,'argv':argv+args,'cwd':str(target),'exit_code':code,'output':str(path),'sha256':sha(path),'input_files':inputs})
 return code

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('operation',choices=['list','guide','prepare','run']);p.add_argument('engine',nargs='?');p.add_argument('--home',type=Path);p.add_argument('--entry',default='main');p.add_argument('--cwd',type=Path);p.add_argument('--receipt',type=Path);p.add_argument('--output',type=Path);p.add_argument('--args-json',type=Path,help='JSON array of native CLI arguments; no shell interpolation');a=p.parse_args();verify(a.home)
 if a.operation=='list':print(json.dumps([guide(e['id'],a.home) for e in load_lock()['engines']],ensure_ascii=False,indent=2));return 0
 if not a.engine:p.error('engine ID is required')
 if a.operation=='guide':print(json.dumps(guide(a.engine,a.home),ensure_ascii=False,indent=2))
 elif a.operation=='prepare':print(prepare(a.engine,a.home))
 else:
  args=read(a.args_json) if a.args_json else []
  if not isinstance(args,list) or not all(isinstance(v,str) for v in args):raise ValueError('args-json must contain a string array')
  return execute(a.engine,a.entry,args,a.home,a.cwd,a.receipt,a.output)
 return 0
if __name__=='__main__':
 try:sys.exit(main())
 except (ValueError,OSError,RuntimeError,subprocess.CalledProcessError) as e:sys.exit('FAIL: '+str(e))
