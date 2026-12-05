#!/usr/bin/env python3
"""Call native Machine/Teardown recorders and Anatomy PNG capture, then verify."""
import argparse,pathlib,subprocess,json,os,hashlib,time
p=argparse.ArgumentParser();p.add_argument('engine',choices=['machine','teardown','anatomy']);p.add_argument('--source',type=pathlib.Path,required=True);p.add_argument('--input',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--root',type=pathlib.Path);p.add_argument('--width',type=int,default=480);p.add_argument('--height',type=int,default=640);p.add_argument('--fps',type=int,default=15);p.add_argument('--seconds',type=float,default=4);p.add_argument('--still',type=float);p.add_argument('--overwrite',action='store_true',help='explicitly replace this output and its verification files');a=p.parse_args()
for key in ['source','input','out','root']:
 if getattr(a,key) is not None:setattr(a,key,getattr(a,key).resolve())
if min(a.width,a.height,a.fps,a.seconds)<=0:raise SystemExit('positive dimensions/fps/duration required')
if a.engine=='machine' and a.out.suffix!='.mp4':raise SystemExit('Machine adapter requires .mp4')
if a.engine=='anatomy' and a.out.suffix!='.png':raise SystemExit('Anatomy native entry only guarantees PNG; use .png')
if a.engine=='teardown' and a.out.suffix!=('.png' if a.still is not None else '.mp4'):raise SystemExit('Teardown requires .mp4, or .png with --still')
if a.engine!='anatomy' and a.still is None and round(a.seconds*a.fps)<1:raise SystemExit('at least one video frame required')
a.out.parent.mkdir(parents=True,exist_ok=True)
if a.out==a.input:raise SystemExit('input and output must differ')
if a.engine!='anatomy' and a.out.suffix=='.mp4' and (a.width%2 or a.height%2):raise SystemExit('H.264 yuv420p requires even dimensions')
# Preserve user outputs by default; explicit overwrite clears stale completion evidence.
outputs=[a.out,a.out.with_suffix(a.out.suffix+'.json')]
if a.out.suffix=='.mp4':
 outputs += [a.out.with_name(a.out.stem+f'-t{t:g}.png') for t in [0,round(a.seconds/2,3),round(a.seconds-1/a.fps,3)]]
existing=[str(f) for f in outputs if f.exists()]
if existing and not a.overwrite:raise SystemExit('refusing existing output(s); use --overwrite explicitly: '+', '.join(existing))
if not a.source.is_dir() or not a.input.exists():raise SystemExit('source directory and native input must exist')
if a.overwrite:
 for f in outputs:f.unlink(missing_ok=True)
ff=pathlib.Path(__file__).with_name('ffmpeg_limited.py').resolve()
env={**os.environ,'CHROMIUM':os.environ.get('CHROMIUM','/usr/bin/chromium'),'CHROME_PATH':os.environ.get('CHROME_PATH','/usr/bin/chromium'),'FFMPEG':str(ff),'TEARDOWN_OUT':str(a.out.parent/'teardown-build')}
commands=[]
def run(cmd,**kw):
 cmd=list(map(str,cmd));commands.append(cmd);print('+',json.dumps(cmd),flush=True);subprocess.run(cmd,env=env,check=True,timeout=1800,**kw)
start=time.time();page=a.input
if a.engine=='machine':
 if a.out.suffix!='.mp4':raise SystemExit('Machine adapter requires .mp4')
 cmd=['node',a.source/'scripts/record.mjs',page,a.out,'--w',a.width,'--h',a.height,'--ss',1,'--fps',a.fps,'--from',0,'--to',a.seconds]
 if a.root:cmd+=['--root',a.root]
 run(cmd)
elif a.engine=='teardown':
 if page.is_dir():
  run(['node',a.source/'sims/build.mjs',page]);native_input=page.name
 else:
  native_input=str(page)
 cmd=['node',a.source/'sims/capture.mjs',native_input,'--out',a.out,'--size',f'{a.width}x{a.height}','--dpr',1,'--fps',a.fps,'--from',0,'--to',a.seconds]
 if a.still is not None:cmd+=['--still',a.still]
 run(cmd)
else:
 if a.out.suffix!='.png':raise SystemExit('Anatomy native entry only guarantees PNG; use .png')
 run(['node',a.source/'scripts/capture.mjs',page,'--out',a.out,'--width',a.width,'--height',a.height,'--scale',1,'--wait',300,'--select','main','--reduced'])
if not a.out.is_file() or a.out.stat().st_size<1000:raise RuntimeError('missing or suspiciously small output')
report={'engine':a.engine,'native_commands':commands,'wall_seconds':round(time.time()-start,3),'output':str(a.out),'sha256':hashlib.sha256(a.out.read_bytes()).hexdigest(),'bytes':a.out.stat().st_size,'kind':'native-static-png' if a.engine=='anatomy' else 'native-video' if a.out.suffix=='.mp4' else 'native-png','source_commit':subprocess.check_output(['git','-C',str(a.source),'rev-parse','HEAD'],text=True).strip()}
if a.out.suffix=='.mp4':
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-count_frames','-show_streams','-show_format','-of','json',str(a.out)],text=True));s=probe['streams'][0]
 expected=round(a.seconds*a.fps)
 if int(s['nb_read_frames'])!=expected:raise RuntimeError(f'frame count differs: {s["nb_read_frames"]} != {expected}')
 if (s['width'],s['height'])!=(a.width,a.height):raise RuntimeError('dimensions differ')
 if abs(float(s['duration'])-expected/a.fps)>1/a.fps+.005:raise RuntimeError('duration differs')
 run([ff,'-v','error','-xerror','-i',a.out,'-f','null','-'])
 report['probe']=probe;report['full_decode']='passed';report['expected_frames']=expected
 for t in [0,round(a.seconds/2,3),round(a.seconds-1/a.fps,3)]:
  run([ff,'-v','error','-y','-ss',t,'-i',a.out,'-frames:v',1,a.out.with_name(a.out.stem+f'-t{t:g}.png')])
else:
 from PIL import Image,ImageStat
 im=Image.open(a.out).convert('RGB');report['size']=im.size;report['stddev']=ImageStat.Stat(im).stddev
 if max(report['stddev'])<4:raise RuntimeError('near-blank image')
a.out.with_suffix(a.out.suffix+'.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
