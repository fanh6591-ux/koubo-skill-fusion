#!/usr/bin/env python3
"""Koubo's shared video / narration script / text workflow.

The host agent does semantic interpretation. These commands retain source identity,
validate its explicit plan, invoke real renderers, and produce reviewable artifacts.
"""
import argparse, copy, hashlib, importlib.util, json, math, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from html import escape
from bootstrap_full16 import home_path, load_lock, verify

ROOT=Path(__file__).resolve().parents[1]
BRIDGE=ROOT/'html-motion'
sys.path.insert(0,str(BRIDGE/'scripts'))
spec=importlib.util.spec_from_file_location('ksf_paper_renderer',BRIDGE/'runtime/render_scene.py')
renderer=importlib.util.module_from_spec(spec);spec.loader.exec_module(renderer)
ID=re.compile(r'^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$')

def read(path):return json.loads(Path(path).read_text(encoding='utf-8'))
def write(path,value):Path(path).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def sha(path):
 with Path(path).open('rb') as stream:
  h=hashlib.sha256()
  for chunk in iter(lambda:stream.read(1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def run(argv,**kw):return subprocess.run([str(x) for x in argv],check=True,**kw)
def probe(path):
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(path)]))
def duration(path):return float(probe(path)['format']['duration'])
def need(cond,message):
 if not cond:raise ValueError(message)
def text(value,label):need(isinstance(value,str) and len(value.strip())>=2,label+' must be meaningful text')
def path_in(project,value):
 p=Path(value);return p.resolve() if p.is_absolute() else (project/p).resolve()
def locked_source(project):
 source=read(project/'project.json');path=path_in(project,source['input']['path'])
 need(path.is_file() and sha(path)==source['input']['sha256'],'Input changed or missing; initialize a new project')
 return source,path

def init(source,out,kind,target):
 source=Path(source).resolve();out=Path(out).absolute()
 need(source.is_file(),'Input must be a local file; download videos privately first')
 need(not out.exists() and not out.is_symlink(),'Project already exists')
 if kind=='auto':
  kind='video' if source.suffix.lower() in {'.mp4','.mov','.mkv','.webm','.avi','.m4v'} else 'text'
 target=target or ('video' if kind=='script' else 'html')
 if kind!='video':need(bool(source.read_text(encoding='utf-8').strip()),'Empty text input')
 out.mkdir(parents=True);(out/'private').mkdir()
 project={'schema':'koubo-project/4','input':{'kind':kind,'path':str(source),'sha256':sha(source)},'target':target}
 write(out/'project.json',project)
 choices=[]
 for e in load_lock()['engines']:
  base=home_path()/'full16/sources'/e['id'];guides=sorted(str(p.relative_to(base)) for p in base.rglob('SKILL.md') if '.git' not in p.parts)
  choices.append({'id':e['id'],'use':'skip','reason':'','guide':guides[0] if guides else '', 'guide_sha256':''})
 plan={'schema':'koubo-plan/4','source_sha256':project['input']['sha256'],'review':{'status':'pending','summary':'','audience':'','observations':[],'audio':'unreviewed' if kind=='video' else 'not-applicable'},'skills':choices,'relationships':[],
       'story':{'schema':'isaac-motion-story/1','id':'my-story','source':{'kind':'video' if kind=='video' else 'text'},'article':{'title':'','sections':[]},'scenes':[]},
       'narration':{'mode':'required' if kind=='script' else 'silent','segments':[]}}
 write(out/'plan.json',plan)
 (out/'NEXT.md').write_text('Read the input, all 16 applicable guides, then fill plan.json. This draft is NOT an understanding result.\nVideo: run unified inspect; actually view timestamped frames and verify speech/ASR. Record reviewed observations and audio status.\nEach selected skill needs a real guide hash and a concrete reuse reason. Native SeeCode scenes use kind=seecode and native_spec.\nNarration script: choose provided per-scene audio or explicit simon-edge; silent is allowed only as a disclosed preview.\nRun unified validate, then unified build. See references/unified-workflow.md.\n')
 return {'project':str(out),'kind':kind,'target':target,'state':'needs-agent-understanding'}

def inspect(project,interval,asr,model):
 project=Path(project).resolve();source,path=locked_source(project)
 need(source['input']['kind']=='video','inspect is for videos; read text/script directly')
 meta=probe(path);audio=any(s['codec_type']=='audio' for s in meta['streams'])
 dest=project/'private/evidence';need(not dest.exists(),'Evidence exists; preserve it and initialize another project for another analysis')
 args=[sys.executable,BRIDGE/'scripts/extract_video.py',path,'--output',dest,'--interval',str(interval)]
 if audio:args+=['--audio']
 run(args)
 if asr and audio:
  from faster_whisper import WhisperModel
  cache=home_path()/'models/whisper';cache.mkdir(parents=True,exist_ok=True)
  whisper=WhisperModel(model,device='cpu',compute_type='int8',download_root=str(cache),cpu_threads=2)
  segments,info=whisper.transcribe(str(dest/'audio.wav'),word_timestamps=True,vad_filter=True)
  transcript={'language':info.language,'segments':[{'start':s.start,'end':s.end,'text':s.text} for s in segments],'state':'machine-transcription-requires-review'}
  write(dest/'transcript.json',transcript)
 return {'evidence':str(dest),'audio_present':audio,'transcript':bool(asr and audio),'understood':False}

def checked_native_spec(native):
 need(set(native)<=set(('type','title','subtitle','nodes','edges','lang')),'Unknown public diagram field')
 need(native.get('type') in ['flowchart','architecture','state'],'Unsupported SeeCode adapter type')
 nodes=native.get('nodes');edges=native.get('edges')
 need(isinstance(nodes,list) and 1<=len(nodes)<=9 and isinstance(edges,list) and len(edges)<=12,'Use 1–9 nodes and at most 12 edges')
 scalar=lambda v:type(v) in (str,int,float,bool) or v is None
 for node in nodes:
  need(isinstance(node,dict) and set(node)<=set(('id','label','sub','tag','kind','focal','shape','row','col','icon')) and all(scalar(v) for v in node.values()),'Unknown public diagram node field or nested metadata')
 for edge in edges:
  if isinstance(edge,list):need(2<=len(edge)<=4 and all(isinstance(v,str) for v in edge),'Diagram edge must contain public strings')
  else:need(isinstance(edge,dict) and set(edge)<=set(('id','from','to','label','kind','both','change')) and all(scalar(v) for v in edge.values()),'Unknown public diagram edge field or nested metadata')
 return copy.deepcopy(native)

def validate(project,require_review=True,plan_snapshot=None):
 project=Path(project).resolve();source,path=locked_source(project);plan=read(project/'plan.json') if plan_snapshot is None else plan_snapshot
 need(plan.get('schema')=='koubo-plan/4','Unknown plan schema')
 need(plan.get('source_sha256')==source['input']['sha256'],'Plan is bound to a different input')
 story=plan['story'];need(ID.fullmatch(story['id']) is not None,'Invalid story id')
 text(story['article']['title'],'Article title')
 scenes=story['scenes'];sections=story['article']['sections']
 need(1<=len(scenes)<=64 and len(sections)==len(scenes),'Use 1–64 scenes, exactly one section per scene')
 ids=[s['id'] for s in scenes];need(len(set(ids))==len(ids) and all(ID.fullmatch(i) for i in ids),'Scene IDs must be unique slugs')
 refs=[s['scene_id'] for s in sections];need(set(refs)==set(ids) and len(set(refs))==len(refs),'Sections must map scenes exactly once')
 need(len({s['id'] for s in sections})==len(sections),'Duplicate section id')
 need(story['source']['kind']==('video' if source['input']['kind']=='video' else 'text'),'Story source kind differs from input')
 for scene in scenes:
  need(type(scene['duration_ms']) is int and 1000<=scene['duration_ms']<=120000,'Scene duration must be 1000–120000ms')
  section=next(s for s in sections if s['scene_id']==scene['id'])
  need(ID.fullmatch(section['id']) is not None,'Invalid section id');text(section['title'],'Section title')
  need(isinstance(section['paragraphs'],list) and section['paragraphs'],'Paragraphs required')
  for p in section['paragraphs']:text(p,'Paragraph')
  text(scene['title'],'Scene title')
  if scene['kind']=='seecode':
   checked_native_spec(scene['native_spec'])
   need('labels' not in scene,'SeeCode uses native_spec, not paper labels')
  else:
   from manifest import validate as validate_paper
   paper_scene={k:v for k,v in scene.items() if k!='video_clip'}
   one={**story,'article':{'title':story['article']['title'],'sections':[section]},'scenes':[paper_scene]};validate_paper(one)
 review=plan['review']
 if require_review:
  need(review['status']=='reviewed','Host agent must understand/review the material before rendering')
  text(review['summary'],'Understanding summary');text(review['audience'],'Audience')
  need(review.get('observations'),'Record actual observations, not just a reviewed boolean')
  for observation in review['observations']:text(observation['meaning'],'Observation meaning')
  if source['input']['kind']=='video':
   evidence=read(project/'private/evidence/evidence.json');need(evidence['video_sha256']==sha(path),'Video evidence mismatches input')
   allowed={f['file'] for f in evidence['frames']};seen=set()
   for ob in review['observations']:
    need(ob.get('frame') in allowed,'Each video observation must cite an extracted frame')
    file=project/'private/evidence'/ob['frame'];need(ob.get('sha256')==sha(file),'Reviewed frame changed')
    seen.add(ob['frame'])
   need(len(seen)>=min(3,len(allowed)),'Review start/middle/end frames, plus any short critical action')
   audio=bool(evidence.get('audio'))
   need(review.get('audio') in (['speech-reviewed','no-speech-reviewed'] if audio else ['no-audio']),'Assess source audio explicitly')
   if review['audio']=='speech-reviewed':
    transcript=project/'private/evidence/transcript.json';need(transcript.is_file(),'Speech needs a timed transcript (ASR or verified manual)')
    need(review.get('transcript_sha256')==sha(transcript),'Speech transcript changed or was not reviewed')
 choices=plan['skills'];lock={e['id']:e for e in load_lock()['engines']}
 need(len(choices)==16 and {c['id'] for c in choices}==set(lock),'Record selected/skipped reasoning for all 16 skills')
 selected=[]
 for c in choices:
  need(c['use'] in ['skip','method','native'],'Skill use must be skip/method/native');text(c['reason'],'Skill reasoning')
  if c['use']!='skip':
   base=home_path()/'full16/sources'/c['id'];guide=(base/c['guide']).resolve()
   need(guide.is_relative_to(base.resolve()) and guide.name=='SKILL.md','Guide must be a real upstream SKILL.md')
   need(guide.is_file() and c['guide_sha256']==sha(guide),'Selected skill guide hash mismatch: '+c['id']);selected.append(c['id'])
 need(selected,'Select at least one original skill with an explicit reuse rationale')
 if any(s['kind']=='seecode' for s in scenes):need(any(c['id']=='seecode' and c['use']=='native' for c in choices),'SeeCode scenes require native selection')
 for relation in plan['relationships']:
  need(relation['from'] in ids and relation['to'] in ids,'Unknown relationship scene');text(relation['because'],'Relationship cause')
 for scene in scenes:
  if 'video_clip' in scene:
   clip=scene['video_clip'];file=path_in(project,clip['file']);receipt=read(path_in(project,clip['native_receipt']))
   need(file.is_file() and sha(file)==clip['sha256']==receipt.get('sha256'),'Native video/receipt hash mismatch')
   need(receipt.get('schema')=='koubo-native-run/3' and receipt.get('exit_code')==0,'Require a successful engine run receipt')
   need(receipt.get('commit')==lock.get(receipt.get('engine'),{}).get('commit'),'Native receipt source pin mismatch')
   need(any(c['id']==receipt['engine'] and c['use']=='native' for c in choices),'Native clip engine must be selected')
 narration=plan['narration'];need(narration['mode'] in ['silent','provided','simon-edge'],'Choose silent, provided audio, or simon-edge narration explicitly')
 if narration['mode']=='simon-edge':need(any(c['id']=='simon-skills' and c['use']=='native' and c['guide']=='skills/whiteboard-video/SKILL.md' for c in choices),'Simon TTS requires the actual whiteboard-video guide and native selection')
 if narration['mode']!='silent':
  ns=narration['segments'];need([x['scene_id'] for x in ns]==refs,'Narration order must match article/scene order')
  for n in ns:
   text(n['text'],'Narration text')
   if narration['mode']=='provided':
    f=path_in(project,n['audio']);need(f.is_file() and n['sha256']==sha(f),'Narration audio missing/changed')
 return source,plan

def public_story(story):
 # Project evidence, native receipts and unknown extension fields stay private.
 result={'schema':'koubo-public-story/4','id':story['id'],'source':{'kind':story['source']['kind']},'article':{'title':story['article']['title'],'sections':[]},'scenes':[]}
 for section in story['article']['sections']:result['article']['sections'].append({k:copy.deepcopy(section[k]) for k in ('id','title','paragraphs','scene_id')})
 for scene in story['scenes']:
  item={k:copy.deepcopy(scene[k]) for k in ('id','kind','title','duration_ms')}
  for k in ('labels','native_spec'):
   if k in scene:item[k]=checked_native_spec(scene[k]) if k=='native_spec' else copy.deepcopy(scene[k])
  result['scenes'].append(item)
 return result

def build_html(plan,dest,video_hold=False):
 dest.mkdir();story=plan['story'];scenes={s['id']:s for s in story['scenes']};body='';native_receipts=[]
 for section in story['article']['sections']:
  scene=scenes[section['scene_id']]
  if scene['kind']=='seecode':
   with tempfile.TemporaryDirectory(prefix='ksf-sc-') as tmp:
    tmp=Path(tmp);write(tmp/'spec.json',scene['native_spec'])
    run(['node',ROOT/'scripts/unified/seecode_fragment.mjs',home_path()/'full16/sources/seecode',tmp/'spec.json',scene['id'],tmp/'svg.json'])
    result=read(tmp/'svg.json');svg=result['svg']
   markup=f'<figure class="paper-scene ksf-native-scene" data-paper-scene data-paper-motion data-scene-id="{scene["id"]}" data-kind="seecode" data-duration-ms="{scene["duration_ms"]}">{svg}<figcaption>{escape(scene["title"])}</figcaption></figure>'
   native_receipts.append({'scene':scene['id'],'engine':'seecode','commit':next(e['commit'] for e in load_lock()['engines'] if e['id']=='seecode'),'svg_sha256':hashlib.sha256(svg.encode()).hexdigest(),'problems':result['problems']})
  else:markup=renderer.scene(scene)
  if video_hold:markup=markup.replace('data-paper-scene','data-video-hold="true" data-paper-scene',1)
  body+=f'<section id="{section["id"]}"><h2>{escape(section["title"])}</h2>'+''.join('<p>'+escape(p)+'</p>' for p in section['paragraphs'])+markup+'</section>'
 css=(BRIDGE/'runtime/paper-motion.css').read_text()+'\n.isaac-lesson[data-isaac-lesson] .ksf-native-scene{padding:20px 10px;box-sizing:border-box;min-height:240px;display:flex;flex-direction:column;justify-content:center}.isaac-lesson[data-isaac-lesson] .ksf-native-scene svg{width:100%;height:auto;overflow:visible;min-height:180px;max-height:600px}.isaac-lesson[data-isaac-lesson] .ksf-native-scene .e-token{display:none}\n'
 js=(ROOT/'scripts/unified/seecode_motion.js').read_text()+'\n'+(BRIDGE/'runtime/paper-motion.js').read_text()
 wrapped=f'<div class="ioa-body isaac-lesson" data-isaac-lesson="{story["id"]}">{body}</div>'
 (dest/'article.fragment.html').write_text(wrapped)
 page=renderer.standalone(body,story['article']['title'],css,js).replace('data-isaac-lesson="paper-demo"','data-isaac-lesson="'+story['id']+'"')
 (dest/'index.html').write_text(page);(dest/'motion.css').write_text(css);(dest/'motion.js').write_text(js)
 write(dest/'manifest.json',public_story(story))
 return native_receipts

def cache_report():
 base=home_path();return {'home':str(base),'source_check':verify(raise_error=False),'source_cache':str(base/'full16/sources'),'engine_runtime':str(base/'full16/runtime'),'shared_models':str(base/'models'),'html_video_runtime':str(base/'full16/unified-runtime'),'note':'Shared sources and models; each engine retains its own compatible runtime. Source readiness is not runtime readiness.'}

def setup_runtime(profile):
 base=home_path()/'full16/unified-runtime';base.mkdir(parents=True,exist_ok=True)
 if profile in ['html','all','tts','asr']:
  py=base/'venv/bin/python'
  if not py.exists():run([sys.executable,'-m','venv',base/'venv'])
  deps=['jsonschema==4.23.0']+(['edge-tts==7.3.1'] if profile in ['all','tts'] else [])+(['faster-whisper==1.2.1','av>=11,<19'] if profile in ['all','asr'] else [])
  run([py,'-m','pip','install',*deps])
 if profile in ['video','all']:
  need(shutil.which('npm'),'Install Node>=20 and npm')
  write(base/'package.json',{'name':'koubo-unified-runtime','private':True,'dependencies':{'playwright-core':'1.58.2'}})
  run(['npm','install','--ignore-scripts','--no-audit','--no-fund'],cwd=base)
 return {'runtime':str(base),'system_requirements':'Chromium, FFmpeg and Chinese fonts are installed by the host on the media machine'}

def narrate(plan,project,private,allow_network):
 mode=plan['narration']['mode']
 if mode=='silent':return {}
 segments=plan['narration']['segments']
 if mode=='provided':return {n['scene_id']:path_in(project,n['audio']) for n in segments}
 need(allow_network,'simon-edge sends the narration to Microsoft; pass --allow-network-tts deliberately or provide local audio')
 base=home_path()/'full16/unified-runtime';py=base/'venv/bin/python'
 need(py.is_file(),'Run unified setup --profile tts first')
 tts=private/'tts';(tts/'scenes').mkdir(parents=True)
 write(tts/'scenes/script.json',[{'name':n['scene_id'],'segments':[n['text']]} for n in segments])
 native=home_path()/'full16/sources/simon-skills/skills/whiteboard-video/lib/tts-edge.py'
 env=os.environ.copy();env['VOICE']=plan['narration'].get('voice','zh-CN-YunxiNeural');env['RATE']=plan['narration'].get('rate','+2%')
 run([py,native,tts],env=env)
 return {n['scene_id']:tts/'audio'/(n['scene_id']+'.mp3') for n in segments}

def srt_time(ms):
 ms=round(ms);h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
 return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'

def normalized_timing(clip_seconds,audio_seconds,fps):
 need(audio_seconds is None or clip_seconds+1e-6>=audio_seconds,'Video is shorter than narration; explicitly extend the native clip before building')
 frames=math.ceil(clip_seconds*fps-1e-8)
 return frames,frames/fps

def build_video(plan,project,public,private,fps,chromium,allow_network):
 need(shutil.which('ffmpeg') and shutil.which('ffprobe'),'Install FFmpeg first')
 need(Path(chromium).is_file(),'Pass a real Chromium executable with --chromium')
 need(1<=fps<=60,'fps must be 1–60')
 audio=narrate(plan,project,private,allow_network);video_plan=copy.deepcopy(plan)
 for s in video_plan['story']['scenes']:
  if s['id'] in audio:
   d=duration(audio[s['id']]);need(0<d<=120,'Audio scene length must be <=120s')
   s['duration_ms']=max(1000,math.floor(math.ceil(d*fps)*1000/fps))
 html=private/'video-html';build_html(video_plan,html,video_hold=True)
 runtime=home_path()/'full16/unified-runtime';need((runtime/'node_modules/playwright-core').is_dir(),'Run unified setup --profile video first')
 exporter=runtime/'export_frames.mjs';shutil.copyfile(BRIDGE/'scripts/export_frames.mjs',exporter)
 clips=[];clock=0;subs=[];records=[]
 scenes={s['id']:s for s in video_plan['story']['scenes']};narrations={n['scene_id']:n['text'] for n in plan['narration'].get('segments',[])}
 for section in video_plan['story']['article']['sections']:
  s=scenes[section['scene_id']];ident=s['id'];clip=private/(ident+'.mp4')
  if 'video_clip' in s:
   shutil.copyfile(path_in(project,s['video_clip']['file']),clip)
   if ident in audio:need(abs(duration(clip)-duration(audio[ident]))<.1,'Native clip and narration durations differ; normalize explicitly before building')
  else:run(['node',exporter,'--html',html/'index.html','--selector',f'[data-paper-scene][data-scene-id="{ident}"]','--out',clip,'--fps',str(fps),'--chromium',chromium,'--height','900'])
  # Normalize every source to the same frame size; never trim narration to fit a guessed animation length.
  normalized=private/(ident+'-normalized.mp4');frames,d=normalized_timing(duration(clip),duration(audio[ident]) if ident in audio else None,fps)
  args=['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-i',clip]
  if ident in audio:args+=['-i',audio[ident]]
  args+=['-map','0:v:0','-vf',f'scale=720:900:force_original_aspect_ratio=decrease,pad=720:900:(ow-iw)/2:(oh-ih)/2:color=0x080808,fps={fps},tpad=stop_mode=clone:stop_duration=1,trim=end_frame={frames},setpts=PTS-STARTPTS','-r',str(fps),'-fps_mode','cfr','-video_track_timescale','90000','-c:v','libx264','-threads','2','-pix_fmt','yuv420p']
  if ident in audio:args+=['-map','1:a:0','-af','apad','-c:a','aac','-ar','48000','-ac','2','-t',str(d)]
  else:args+=['-an']
  args+=[normalized];run(args);clips.append(normalized)
  if ident in narrations:
   subs.append(f'{len(subs)+1}\n{srt_time(clock*1000)} --> {srt_time((clock+d)*1000)}\n{narrations[ident]}\n')
  records.append({'scene_id':ident,'duration_s':d,'clip_sha256':sha(normalized),'capture_receipt':read(path_in(project,s['video_clip']['native_receipt'])) if 'video_clip' in s else read(str(clip)+'.receipt.json')});clock+=d
 # These are generated slug filenames under our own staging directory, not arbitrary concat directives.
 concat=private/'concat.txt';concat.write_text(''.join("file '"+p.name+"'\n" for p in clips))
 movie=public/'animation.mp4';run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-f','concat','-safe','1','-i',concat,'-c','copy','-movflags','+faststart',movie])
 run(['ffmpeg','-v','error','-i',movie,'-f','null','-'])
 meta=probe(movie);need(abs(float(meta['format']['duration'])-clock)<.15,'Final duration mismatch')
 if subs:(public/'captions.srt').write_text('\n'.join(subs))
 return {'audio':plan['narration']['mode'],'timing':'audio-measured; generated scenes hold their completed pose for the final 15%','duration_s':clock,'sha256':sha(movie),'clips':records,'full_decode':True}

def build(project,out,target,fps,chromium,allow_network):
 project=Path(project).resolve();plan_bytes=(project/'plan.json').read_bytes();plan_hash=hashlib.sha256(plan_bytes).hexdigest();source,plan=validate(project,plan_snapshot=json.loads(plan_bytes));out=Path(out).absolute()
 target=target or source['target'];need(target in ['html','video','both'],'Unknown target')
 need(not out.exists() and not out.is_symlink(),'Output exists; choose a new directory')
 need(not project.is_relative_to(out) and out!=ROOT and not ROOT.is_relative_to(out),'Output may not replace a project or installation')
 out.parent.mkdir(parents=True,exist_ok=True);stage=Path(tempfile.mkdtemp(prefix='.koubo-build-',dir=out.parent))
 try:
  public=stage/'public';public.mkdir();private=stage/'private';private.mkdir();native=[];video=None
  if target in ['html','both']:native=build_html(plan,public/'html')
  if target in ['video','both']:video=build_video(plan,project,public,private,fps,chromium,allow_network)
  need(sha(project/'plan.json')==plan_hash,'Plan changed during build; output not committed')
  validate(project,plan_snapshot=plan) # Recheck source and referenced media before publishing.
  receipt={'schema':'koubo-build/4','target':target,'source_sha256':source['input']['sha256'],'plan_sha256':plan_hash,'native_html':native,'video':video,'review':'pending-visual-and-audio-review','public_files':{str(f.relative_to(public)):sha(f) for f in public.rglob('*') if f.is_file()}}
  write(private/'receipt.json',receipt)
  # Commit only complete artifacts, preserving concurrent or pre-existing output.
  out.mkdir();os.rename(public,out/'public');os.rename(private,out/'private')
  return {'output':str(out),'target':target,'review':receipt['review'],'share_only':str(out/'public')}
 finally:shutil.rmtree(stage)

def review_output(project,output,notes,audio_review):
 output=Path(output).resolve();source,plan=validate(Path(project).resolve());r=read(output/'private/receipt.json')
 need(r['plan_sha256']==sha(Path(project)/'plan.json'),'Plan changed; rebuild')
 files=list((output/'public').rglob('*'));need(not any(f.is_symlink() for f in files),'Public symlinks are not allowed')
 need({str(f.relative_to(output/'public')) for f in files if f.is_file()}==set(r['public_files']),'Public file set changed; rebuild')
 for name,h in r['public_files'].items():need(sha(output/'public'/name)==h,'Public output changed; rebuild')
 text(notes,'Actual visual review notes')
 if r.get('video') and r['video']['audio']!='silent':need(audio_review,'Listen to actual narration before marking the voiced result reviewed')
 r['review']={'status':'reviewed','notes':notes,'audio_reviewed':audio_review};write(output/'private/receipt.json',r)
 return {'reviewed':True,'output':str(output/'public')}

def main():
 p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='op',required=True)
 a=sub.add_parser('init');a.add_argument('input',type=Path);a.add_argument('--out',type=Path,required=True);a.add_argument('--kind',choices=['auto','text','script','video'],default='auto');a.add_argument('--target',choices=['html','video','both'])
 a=sub.add_parser('inspect');a.add_argument('project',type=Path);a.add_argument('--interval',type=float,default=8);a.add_argument('--asr',action='store_true');a.add_argument('--model',default='small')
 a=sub.add_parser('validate');a.add_argument('project',type=Path)
 a=sub.add_parser('build');a.add_argument('project',type=Path);a.add_argument('--out',type=Path,required=True);a.add_argument('--target',choices=['html','video','both']);a.add_argument('--fps',type=int,default=15);a.add_argument('--chromium',default=os.environ.get('KSF_CHROME','/usr/bin/chromium'));a.add_argument('--allow-network-tts',action='store_true')
 a=sub.add_parser('review');a.add_argument('project',type=Path);a.add_argument('output',type=Path);a.add_argument('--notes',required=True);a.add_argument('--audio-reviewed',action='store_true')
 sub.add_parser('cache')
 a=sub.add_parser('setup');a.add_argument('--profile',choices=['html','video','tts','asr','all'],default='all')
 a=p.parse_args()
 if a.op=='init':result=init(a.input,a.out,a.kind,a.target)
 elif a.op=='inspect':result=inspect(a.project,a.interval,a.asr,a.model)
 elif a.op=='validate':s,v=validate(a.project);result={'valid':True,'kind':s['input']['kind'],'target':s['target'],'scenes':len(v['story']['scenes'])}
 elif a.op=='build':result=build(a.project,a.out,a.target,a.fps,a.chromium,a.allow_network_tts)
 elif a.op=='cache':result=cache_report()
 elif a.op=='setup':result=setup_runtime(a.profile)
 else:result=review_output(a.project,a.output,a.notes,a.audio_reviewed)
 print(json.dumps(result,ensure_ascii=False,indent=2));return 0
if __name__=='__main__':
 try:sys.exit(main())
 except (ValueError,OSError,KeyError,subprocess.CalledProcessError) as e:sys.exit('FAIL: '+str(e))
