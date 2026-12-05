"""Versioned scene contracts, real renderer adapter and evidence-bound delivery gate.

All timing is integer frames on the EDITED timeline. Semantic planning/review belongs
 to the host agent. This CLI must never fabricate that review from file existence.
"""
import argparse, hashlib, json, math, os, re, shutil, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
FAMILIES={'paper-cut','ink-drawing','character-action','kinetic-type','spatial-layers'}
FEATURES={
 'paper-cut':{'paper_texture','cut_edges','layer_shadows','object_action','on_twos'},
 'ink-drawing':{'progressive_strokes','connected_process','cue_sync'},
 'character-action':{'consistent_character','physical_action','cause_and_effect'},
 'kinetic-type':{'typographic_hierarchy','word_timed_reveal'},
 'spatial-layers':{'spatial_depth','separate_layers','cue_sync'}}
PIN='4ae27d2'
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def write(p,v):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def digest(p):
 h=hashlib.sha256()
 with open(p,'rb') as f:
  for block in iter(lambda:f.read(1048576),b''):h.update(block)
 return h.hexdigest()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def nonempty(x):return isinstance(x,str) and bool(x.strip())
def validate(plan):
 need(plan.get('schema')=='koubo-director/2','schema must be koubo-director/2')
 need(plan.get('fps')==30,'version 2 currently supports 30 fps')
 need(type(plan.get('duration_frames')) is int and plan['duration_frames']>0,'invalid frame count')
 required=set(plan.get('required_families',[]));need(required<=FAMILIES,'unknown required family')
 need(isinstance(plan.get('shots'),list) and plan['shots'],'shots are required')
 ids=set();families=set();end=0
 for s in plan['shots']:
  ident=s.get('id');need(isinstance(ident,str) and re.fullmatch(r'[a-z][a-z0-9-]{0,50}',ident) and ident not in ids,'invalid or duplicate shot id');ids.add(ident)
  a,b=s.get('start_frame'),s.get('end_frame');need(type(a) is int and type(b) is int and end<=a<b<=plan['duration_frames'],'shots overlap or exceed timeline');end=b
  need(nonempty(s.get('purpose')) and nonempty(s.get('source_quote')),'each shot needs purpose and source quote')
  need(nonempty(s.get('focus')),'shot needs a primary visual focus')
  change=s.get('visible_change',{});need(isinstance(change,dict) and nonempty(change.get('before')) and nonempty(change.get('after')) and change['before'].strip()!=change['after'].strip(),'shot needs a visible before/after transformation')
  scene=s.get('scene',{});family=scene.get('family');need(family in FAMILIES,'unsupported family');families.add(family)
  need(type(scene.get('frames')) is int and scene['frames']==b-a,'scene duration mismatch')
  need(30<=scene['frames']<=1800,'scene length must be 1–60 seconds')
  for k,lim in [('title',18),('subtitle',32),('eyebrow',35),('source_note',40)]:need(nonempty(scene.get(k)) and len(scene[k])<=lim,f'{ident}: {k} missing or too long')
  if family in ('paper-cut','character-action'):
   names={'collect','reject','keep'} if family=='paper-cut' else {'book','score','practice'}
   labels={'input','filter','reject','output','rule'} if family=='paper-cut' else {'book','score','qualifier','receive','practice'}
   need(isinstance(scene.get('cues'),dict) and names<=scene['cues'].keys(),'missing cues')
   for v in scene['cues'].values():need(type(v) in (float,int) and math.isfinite(v) and 0<=v<scene['frames']/30,'invalid cue time')
   times=[scene['cues'][k] for k in (['collect','reject','keep'] if family=='paper-cut' else ['book','score','practice'])];need(times==sorted(times),'cue order is invalid')
   need(isinstance(scene.get('labels'),dict) and labels<=scene['labels'].keys(),'missing scene labels')
   for k,v in scene['labels'].items():need(nonempty(v) and len(v)<=18,'invalid scene label')
  else:
   key='nodes' if family=='ink-drawing' else 'items';items=scene.get(key)
   need(isinstance(items,list) and 2<=len(items)<=({'ink-drawing':6,'kinetic-type':2,'spatial-layers':4}[family]),'invalid element count')
   last=-1
   for item in items:
    need(isinstance(item,dict),'invalid element')
    for field in (['text','detail'] if key=='nodes' else ['label','text']):need(nonempty(item.get(field)) and len(item[field])<=(12 if field=='detail' else 14 if field=='label' else 9),'element text too long')
    v=item.get('at');need(type(v) in (int,float) and math.isfinite(v) and last<=v<scene['frames']/30,'invalid element cue');last=v
 need(required<=families,'required effect has no real renderer route')
 need(type(plan.get('min_families')) is int and 1<=plan['min_families']<=len(families),'not enough distinct effect families')
 return plan

def render(planfile,engine,outdir,chrome):
 plan=validate(read(planfile));engine=Path(engine).resolve();outdir=Path(outdir).resolve();outdir.mkdir(parents=True,exist_ok=True)
 need(Path(chrome).is_file(),'set --chrome or KSF_CHROME to an installed Chromium')
 need((engine/'tools/scaffold.mjs').is_file(),'engine must point to anidoodle/skills/anidoodle/engine')
 commit=subprocess.check_output(['git','-C',str(engine),'rev-parse','HEAD'],text=True).strip();need(commit.startswith(PIN),'use the tested pinned Anidoodle commit '+PIN)
 receipt=[]
 for shot in plan['shots']:
  ident=shot['id'];project=outdir/'projects'/ident;output=outdir/(ident+'.mp4');fingerprint=hashlib.sha256((json.dumps(shot,sort_keys=True)+commit+digest(ROOT/'assets/director/scene.ts')+digest(ROOT/'assets/papercraft-kit.ts')+digest(ROOT/'scripts/render_anidoodle.mjs')).encode()).hexdigest()
  cache=output.with_suffix('.cache.json')
  if output.is_file() and cache.is_file() and read(cache).get('fingerprint')==fingerprint and read(cache).get('sha256')==digest(output):
   need(Path(str(output)+'.receipt.json').is_file(),'cached clip lacks renderer receipt');print('cached',ident,flush=True)
  else:
   need(not output.exists(),'existing changed output: choose a new output directory')
   if not project.exists():subprocess.run(['node',str(engine/'tools/scaffold.mjs'),str(project),'--linked','--film','scene','--size','1000x900','--duration',str(shot['scene']['frames']/30)],check=True,stdout=subprocess.DEVNULL)
   core=project/'src/canvas-core';shutil.copy2(ROOT/'assets/director/scene.ts',core/'scene.ts');shutil.copy2(ROOT/'assets/papercraft-kit.ts',core/'papercraft-kit.ts');write(core/'scene.json',shot['scene']);write(project/'.koubo-source.json',{'commit':commit})
   subprocess.run(['node',str(ROOT/'scripts/render_anidoodle.mjs'),str(engine),str(project),str(output),str(chrome)],check=True)
   write(cache,{'fingerprint':fingerprint,'sha256':digest(output)})
  receipt.append({'id':ident,'family':shot['scene']['family'],'path':str(output),'sha256':digest(output),'start_frame':shot['start_frame'],'end_frame':shot['end_frame']})
 write(outdir/'render-manifest.json',{'schema':'koubo-render/2','plan_sha256':digest(planfile),'engine_commit':commit,'shots':receipt})
 # The draft is intentionally pending, never passed by an automatic renderer.
 draft={'schema':'koubo-review/2','plan_sha256':digest(planfile),'reviewer':'','shots':[]}
 for s in receipt:
  draft['shots'].append({'id':s['id'],'sha256':s['sha256'],'observed_family':s['family'],'verdict':'pending','features':{f:False for f in sorted(FEATURES[s['family']])},'evidence':[],'notes':''})
 if not (outdir/'visual-review.json').exists():write(outdir/'visual-review.json',draft)
 return receipt

def gate(planfile,outdir,reviewfile):
 plan=validate(read(planfile));outdir=Path(outdir).resolve();manifest=read(outdir/'render-manifest.json');review=read(reviewfile)
 need(manifest.get('schema')=='koubo-render/2' and review.get('schema')=='koubo-review/2','invalid receipt schema')
 need(manifest.get('plan_sha256')==review.get('plan_sha256')==digest(planfile),'plan changed after rendering/review')
 need(nonempty(review.get('reviewer')),'a host visual review is required')
 entries=manifest.get('shots',[]);reviews=review.get('shots',[])
 need(len(entries)==len(plan['shots']) and len({x['id'] for x in entries})==len(entries),'render list mismatch')
 need(len(reviews)==len(plan['shots']) and len({x['id'] for x in reviews})==len(reviews),'review list mismatch')
 m={s['id']:s for s in entries};r={s['id']:s for s in reviews};families=set()
 for shot in plan['shots']:
  ident=shot['id'];need(ident in m and ident in r,'missing shot evidence '+ident)
  clip=outdir/(ident+'.mp4');need(clip.is_file(),'missing rendered clip '+ident)
  h=digest(clip);need(m[ident]['sha256']==r[ident]['sha256']==h,'clip changed after render/review '+ident)
  rr=r[ident];family=shot['scene']['family'];need(rr.get('verdict')=='pass' and rr.get('observed_family')==family,'effect was substituted or not reviewed '+ident)
  need(all(rr.get('features',{}).get(f) is True for f in FEATURES[family]),'requested visual feature missing '+ident)
  need(nonempty(rr.get('notes')) and len(rr['notes'])>=25,'review must explain observed action/legibility '+ident)
  proof=read(str(clip)+'.receipt.json');need(proof['sha256']==h and proof.get('deterministic') is True,'renderer receipt mismatch')
  need(proof['meta']['durationFrames']==shot['scene']['frames'] and proof['unique_frame_hashes']>=2,'bad duration or static animation')
  if family=='paper-cut':need(proof.get('on_twos') is True,'paper on-twos rendering not verified')
  expected={Path(e['path']).name:e['sha256'] for e in proof['proofs']};ev=rr.get('evidence',[])
  need(isinstance(ev,list) and len(set(ev))>=3,'at least three inspected rendered frames are required')
  for name in ev:
   need(name in expected,'unknown evidence frame');f=outdir/(ident+'-frames')/name;need(f.is_file() and digest(f)==expected[name],'evidence frame changed')
  families.add(family)
 return {'passed':True,'distinct_families':sorted(families),'reviewer':review['reviewer'],'scope':'File integrity + explicit host visual review; no automatic aesthetic judgment or ear listening.'}

def main(argv=None):
 p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='cmd',required=True)
 v=sub.add_parser('validate');v.add_argument('plan',type=Path)
 r=sub.add_parser('render');r.add_argument('plan',type=Path);r.add_argument('--engine',required=True,type=Path);r.add_argument('--out',required=True,type=Path);r.add_argument('--chrome',default=os.environ.get('KSF_CHROME','/usr/bin/chromium'))
 g=sub.add_parser('gate');g.add_argument('plan',type=Path);g.add_argument('--renders',required=True,type=Path);g.add_argument('--review',required=True,type=Path)
 a=p.parse_args(argv)
 if a.cmd=='validate':validate(read(a.plan));print('PASS: scene contracts and required routes')
 elif a.cmd=='render':render(a.plan,a.engine,a.out,a.chrome)
 else:print(json.dumps(gate(a.plan,a.renders,a.review),ensure_ascii=False,indent=2))
if __name__=='__main__':
 try:main()
 except (ValueError,OSError,KeyError,TypeError,subprocess.CalledProcessError) as e:sys.exit('FAIL: '+str(e))
