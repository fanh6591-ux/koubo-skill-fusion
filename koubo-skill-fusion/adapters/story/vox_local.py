#!/usr/bin/env python3
"""Data-driven adapter over pinned upstream vox-director.motion.Layer; no provider calls."""
import argparse,hashlib,importlib.util,json,pathlib,subprocess
from PIL import Image

def sha(p):return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
def render(source,project,output,overwrite=False):
 source=pathlib.Path(source).resolve();project=pathlib.Path(project).resolve();output=pathlib.Path(output).resolve()
 if output.exists() and not overwrite:raise FileExistsError(f'Output exists: {output}; use --overwrite explicitly')
 entry=source/'scripts/motion.py'
 if not entry.is_file():raise FileNotFoundError(f'Missing native source: {entry}; install locked vox-director before render')
 spec=importlib.util.spec_from_file_location('vox_native_motion',entry);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 job=json.loads(project.read_text());base=project.parent
 w,h,fps=job['width'],job['height'],job['fps'];duration=job['duration'];count=round(duration*fps)
 if w%2 or h%2 or not 1<=fps<=60 or count<1:raise ValueError('Even dimensions, 1..60 fps and positive duration required')
 if abs(count/fps-duration)>.00001:raise ValueError('Duration must land on frame grid; keep narration unchanged and choose a suitable fps')
 layers=[m.Layer(str((base/a['path']).resolve()),a['keys'],sway=a.get('sway',0),pulse=a.get('pulse',0),shadow=a.get('shadow',True),z=a.get('z',0)) for a in job['layers']]
 layers.sort(key=lambda a:a.z);output.parent.mkdir(parents=True,exist_ok=True)
 cmd=['ffmpeg','-y' if overwrite else '-n','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','-']
 audio=(base/job['audio']).resolve() if job.get('audio') else None
 if audio:cmd+=['-i',str(audio)]
 cmd+=['-map','0:v','-c:v','libx264','-threads','2','-preset','fast','-crf','18','-pix_fmt','yuv420p']
 if audio:cmd+=['-map','1:a','-c:a','aac','-b:a','192k']
 cmd+=['-t',str(duration),'-movflags','+faststart',str(output)]
 proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 try:
  for frame in range(count):
   cv=Image.new('RGBA',(w,h),job.get('background','#f5f0e7'))
   for layer in layers:layer.draw(cv,frame/fps)
   if frame in {0,count//2,count-1}:cv.convert('RGB').save(output.with_name(output.stem+f'-{frame:04d}.png'))
   proc.stdin.write(cv.convert('RGB').tobytes())
  proc.stdin.close()
 except BaseException:
  proc.kill();proc.wait();raise
 if proc.wait():raise RuntimeError('FFmpeg failed')
 subprocess.run(['ffmpeg','-v','error','-i',str(output),'-f','null','-'],check=True)
 receipt={'engine':'vox-director','route':'native motion.Layer/ease with original JSON adapter, not provider scene generation','source_entry':str(entry),'source_sha256':sha(entry),'project_sha256':sha(project),'output_sha256':sha(output),'duration':count/fps,'frames':count,'source_audio_sha256':sha(audio) if audio else None,'audio_policy':'original samples supplied at unchanged speed; MP4 audio AAC re-encoded, not bit-identical PCM','provider_calls':0,'visual_review':'pending'}
 output.with_suffix('.receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n');print(json.dumps(receipt,ensure_ascii=False))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--project',required=True);p.add_argument('--output',required=True);p.add_argument('--overwrite',action='store_true');a=p.parse_args();render(a.source,a.project,a.output,a.overwrite)
