"""A host-authored, source-bound plan for native Full16 inserts. No keyword-only editing decisions."""
import argparse,hashlib,json,math,re,subprocess,sys
from pathlib import Path
from bootstrap_full16 import load_lock,verify,read,write

def sha(p):
 h=hashlib.sha256()
 with Path(p).open('rb') as f:
  for b in iter(lambda:f.read(1048576),b''):h.update(b)
 return h.hexdigest()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def clean(s):return re.sub(r'[\W_]+','',s).lower()
def validate(plan,captions=None):
 need(plan.get('schema')=='koubo-native-director/3','wrong plan schema');need(plan.get('fps')==30,'composition fps must be 30')
 duration=plan.get('duration_frames');need(type(duration)is int and duration>0,'duration_frames must be positive')
 ids={x['id'] for x in load_lock()['engines']};assessment=plan.get('engine_assessment',[])
 need(len(assessment)==16 and {x['id'] for x in assessment}==ids,'assess all 16 engines before editing')
 for a in assessment:
  need(type(a.get('selected'))is bool and len(a.get('reason','').strip())>=8,'every engine needs a concrete content-based decision')
 need(len(plan.get('content_analysis','').strip())>=20,'read transcript and describe meaning, structure, uncertain claims')
 selected={a['id'] for a in assessment if a['selected']};seen=set();last=0
 for s in plan.get('shots',[]):
  need(re.fullmatch(r'[a-z][a-z0-9_-]{0,48}',s.get('id','')) and s['id'] not in seen,'invalid/duplicate shot id');seen.add(s['id'])
  a,b=s.get('start_frame'),s.get('end_frame');need(type(a)is int and type(b)is int and last<=a<b<=duration,'overlap or invalid shot boundaries');last=b
  need(s.get('engine') in selected,'shot engine not selected in assessment')
  for k in ('purpose','focus','source_quote'):need(isinstance(s.get(k),str) and len(s[k].strip())>=2,'missing '+k)
  v=s.get('visible_change',{});need(v.get('before') and v.get('after') and v['before']!=v['after'],'visible change must explain the idea')
  need(isinstance(s.get('visual_checks'),list) and len(s['visual_checks'])>=2 and all(isinstance(x,str) and len(x)>=4 for x in s['visual_checks']),'at least two concrete visual checks')
  need(s['engine']!='kid-papercraft','Kid supplies a prompt handoff; identify the actual rendering engine for an MP4')
  if captions:
   nearby=''.join(c['text'] for c in captions['captions'] if c['end']>=a/30-1 and c['start']<=b/30+1)
   need(clean(s['source_quote']) in clean(nearby),'source quote does not match local transcript: '+s['id'])
 return plan

def normalize(planfile,shot_id,receiptfile,outdir):
 verify();plan=validate(read(planfile));s=next((x for x in plan['shots'] if x['id']==shot_id),None);need(s,'unknown shot')
 r=read(receiptfile);src=Path(r['output']);need(r.get('schema')=='koubo-native-run/3' and r.get('exit_code')==0,'successful native execution receipt required')
 need(r.get('engine')==s['engine'] and sha(src)==r.get('sha256'),'engine/output differs from executed receipt')
 pins={e['id']:e['commit'] for e in load_lock()['engines']};need(r.get('commit')==pins[s['engine']],'different source pin')
 meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(src)]));v=next(x for x in meta['streams'] if x['codec_type']=='video')
 n=s['end_frame']-s['start_frame'];take=s.get('take_start_seconds',0);dur=float(v.get('duration',0));need(type(take) in (int,float) and math.isfinite(take) and take>=0,'bad trim')
 need(dur-take>=n/30-.05,'native clip shorter than shot; never stretch speech or animation silently')
 outdir=Path(outdir);outdir.mkdir(parents=True,exist_ok=True);out=outdir/(shot_id+'.mp4');need(not out.exists(),'output exists')
 subprocess.run(['ffmpeg','-v','error','-nostdin','-n','-ss',str(take),'-i',str(src),'-an','-vf','fps=30,scale=1000:900:force_original_aspect_ratio=decrease,pad=1000:900:(ow-iw)/2:(oh-ih)/2:color=0xf5f3ee,setsar=1','-frames:v',str(n),'-c:v','libx264','-threads','2','-crf','18',str(out)],check=True)
 evidence=outdir/(shot_id+'-frames');evidence.mkdir(exist_ok=True);proof=[]
 for f in sorted({0,n//4,n//2,3*n//4,n-1}):
  p=evidence/(str(f)+'.png');subprocess.run(['ffmpeg','-v','error','-nostdin','-n','-ss',str(f/30),'-i',str(out),'-frames:v','1',str(p)],check=True);proof.append({'frame':f,'path':str(p.resolve()),'sha256':sha(p)})
 record={'schema':'koubo-native-clip/3','shot':s,'engine':s['engine'],'commit':r['commit'],'plan_sha256':sha(planfile),'native_receipt_sha256':sha(receiptfile),'native_output_sha256':r['sha256'],'file':str(out.resolve()),'sha256':sha(out),'frames':n,'proof':proof}
 write(outdir/(shot_id+'.receipt.json'),record)
 write(outdir/(shot_id+'.review.json'),{'status':'pending','clip_sha256':record['sha256'],'plan_sha256':record['plan_sha256'],'observations':'','reviewer':'','checks':{k:False for k in s['visual_checks']},'reviewed_proof':proof})
 return record

def gate(planfile,renders,review_unused=None):
 verify();plan=validate(read(planfile));renderdir=Path(renders)
 for s in plan['shots']:
  r=read(renderdir/(s['id']+'.receipt.json'));v=read(renderdir/(s['id']+'.review.json'));p=renderdir/(s['id']+'.mp4')
  need(r['plan_sha256']==sha(planfile) and r['shot']==s and r['sha256']==sha(p),'changed plan or clip: '+s['id'])
  need(v.get('status')=='pass' and v.get('reviewer') and len(v.get('observations',''))>=20,'visual review still pending: '+s['id'])
  need(v.get('clip_sha256')==r['sha256'] and v.get('plan_sha256')==r['plan_sha256'],'stale review: '+s['id'])
  need(v.get('checks')=={k:True for k in s['visual_checks']},'visual checks failed')
  need(v.get('reviewed_proof')==r['proof'],'review must identify exact proof frames')
  for f in r['proof']:need(sha(f['path'])==f['sha256'],'proof frame changed')
  meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',str(p)]));st=next(x for x in meta['streams'] if x['codec_type']=='video');need(int(st['nb_read_frames'])==s['end_frame']-s['start_frame'] and st['width']==1000 and st['height']==900,'normalized clip dimensions/count differ')
 return {'ready':True,'shots':len(plan['shots']),'scope':'native inputs and recorded frame reviews; not human listening'}

def main():
 p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='op',required=True)
 i=sub.add_parser('init');i.add_argument('--captions',type=Path,required=True);i.add_argument('--out',type=Path,required=True)
 v=sub.add_parser('validate');v.add_argument('plan',type=Path);v.add_argument('--captions',type=Path,required=True)
 n=sub.add_parser('normalize');n.add_argument('plan',type=Path);n.add_argument('--shot',required=True);n.add_argument('--receipt',type=Path,required=True);n.add_argument('--renders',type=Path,required=True)
 g=sub.add_parser('gate');g.add_argument('plan',type=Path);g.add_argument('--renders',type=Path,required=True)
 a=p.parse_args();verify()
 if a.op=='init':
  need(not a.out.exists(),'output exists');caps=read(a.captions);write(a.out,{'schema':'koubo-native-director/3','fps':30,'duration_frames':round(caps['duration']*30),'captions_sha256':sha(a.captions),'content_analysis':'','engine_assessment':[{'id':e['id'],'selected':False,'reason':''} for e in load_lock()['engines']],'shots':[]});print('Draft created. Host must read the video/transcript and fill the plan before validation.')
 elif a.op=='validate':
  d=read(a.plan);need(d.get('captions_sha256')==sha(a.captions),'transcript changed');validate(d,read(a.captions));print('Valid content contract; this does not imply visual approval.')
 elif a.op=='normalize':print(json.dumps(normalize(a.plan,a.shot,a.receipt,a.renders),ensure_ascii=False))
 else:print(json.dumps(gate(a.plan,a.renders),ensure_ascii=False))
if __name__=='__main__':
 try:main()
 except (ValueError,OSError,KeyError,TypeError,subprocess.CalledProcessError) as e:sys.exit('FAIL: '+str(e))
