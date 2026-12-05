#!/usr/bin/env python3
"""Run the unmodified native production build/render/verify; never manufacture reviews."""
import argparse,pathlib,subprocess,sys,json,hashlib,shutil
p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=pathlib.Path);p.add_argument('--project',required=True,type=pathlib.Path);p.add_argument('--output',required=True,type=pathlib.Path);p.add_argument('--overwrite',action='store_true');a=p.parse_args();src=a.source.resolve();job=a.project.resolve();out=a.output.resolve();out.parent.mkdir(parents=True,exist_ok=True)
if out.exists() and not a.overwrite:raise FileExistsError(f'Output exists: {out}; use --overwrite explicitly')
entry=src/'skills/sweety-handdraw-video/scripts/handdraw_video.py'
for stage in ['build','render','verify']:subprocess.run([sys.executable,str(entry),stage,str(job)],check=True)
film=job/'outputs/film.mp4';shutil.copyfile(film,out)
subprocess.run(['ffmpeg','-v','error','-i',str(out),'-f','null','-'],check=True)
d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(out)]))
for name,t in [('first',.04),('mid',d/2),('last',d-.08)]:subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(out),'-frames:v','1',str(out.with_name(out.stem+'-'+name+'.png'))],check=True)
sha=lambda f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest()
r={'engine':'sweety','route':'unmodified native production FilmBuilder + line_drawing/stroke_assets + video_renderer + video_verifier','source_entry_sha256':sha(entry),'output_sha256':sha(out),'runtime_fixture':False,'native_code_modified':False,'user_approval_claimed':False,'duration':d,'visual_review':'pending; source images inspected separately','finalize_called':False}
out.with_suffix('.receipt.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r))
