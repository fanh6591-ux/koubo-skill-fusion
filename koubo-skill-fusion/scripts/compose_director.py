"""FFmpeg compositor for the checked 3:4 talking-head director timeline."""
import argparse, hashlib, json, math, shutil, subprocess, sys
from pathlib import Path
from director import read,write,digest,need,validate,gate
from paper_scene import find_font

def probe(path):return json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',str(path)]))
def pcm_hash(path):
 p=subprocess.Popen(['ffmpeg','-v','error','-i',str(path),'-map','0:a:0','-f','s16le','-ar','48000','-ac','2','pipe:1'],stdout=subprocess.PIPE);h=hashlib.sha256()
 for b in iter(lambda:p.stdout.read(1048576),b''):h.update(b)
 need(p.wait()==0,'audio decode failed');return h.hexdigest()
def stamp(sec):
 cs=round(sec*100);return f'{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}'
def captions_ass(caps,out,duration):
 lines=['[Script Info]','ScriptType: v4.00+','PlayResX: 1080','PlayResY: 1440','WrapStyle: 0','[V4+ Styles]','Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding','Style: Default,Noto Sans CJK SC,44,&H00FFFFFF,&H00FFFFFF,&H0016222B,&H0016222B,-1,0,0,0,100,100,0,0,3,14,0,5,320,55,65,1','[Events]','Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text']
 last=0
 for c in caps:
  a,b=c['start'],c['end'];need(type(a) in (float,int) and type(b) in (float,int) and math.isfinite(a) and math.isfinite(b) and 0<=a<b<=duration+.02 and a>=last,'invalid caption timeline');last=b
  txt=c['text'];need(isinstance(txt,str) and '\n' not in txt and len(txt)<=55,'caption too long; split at phrase boundaries');txt=txt.replace('\\','／').replace('{','（').replace('}','）')
  # Fixed independent caption zone, unaffected by scene overlays.
  lines.append(f'Dialogue: 0,{stamp(a)},{stamp(min(b,duration))},Default,,0,0,0,,{{\\pos(686,1225)}}{txt}')
 out.write_text('\n'.join(lines)+'\n')
def compose(planfile,renders,master,output,review=None,draft=False):
 data=read(planfile)
 native=data.get('schema')=='koubo-native-director/3'
 if native:
  from plan_video import validate as native_validate,gate as native_gate
  plan=native_validate(data)
 else:plan=validate(data)
 renders=Path(renders).resolve();master=Path(master).resolve();output=Path(output).resolve()
 need(not output.exists(),'output exists; choose a new path')
 if not draft:
  if native:native_gate(planfile,renders)
  else:need(review is not None,'final render requires visual review');gate(planfile,renders,review)
 spec=read(master/'src/spec.json');caps=read(master/'src/captions.json');timeline=read(master/'timeline-map.json')
 if native:
  from plan_video import sha
  need(plan.get('captions_sha256')==sha(master/'src/captions.json'),'master transcript changed since planning')
  native_validate(plan,caps)
 dur=plan['duration_frames']/30;need(abs(timeline['duration']-dur)<.02 and timeline['duration_frames']==plan['duration_frames'],'master differs from director timeline')
 need(spec['input']['mode']=='raw','FFmpeg compositor currently accepts raw mode; use legacy Remotion for other inputs')
 cam=master/'public/camera.mp4';audio=master/'public/audio.m4a'
 cm=probe(cam);vs=next(s for s in cm['streams'] if s['codec_type']=='video');need(int(vs['nb_read_frames'])==plan['duration_frames'],'camera frame count mismatch')
 aa=next(s for s in probe(audio)['streams'] if s['codec_type']=='audio');need(aa['codec_name']=='aac' and abs(float(aa['duration'])-dur)<.06,'AAC duration mismatch')
 x,y,w,h=spec['input']['camera']['rect'];need(all(type(v) is int and v>=0 for v in [x,y,w,h]) and w>0 and h>0 and x+w<=vs['width'] and y+h<=vs['height'],'invalid camera crop')
 work=output.with_suffix('.work');work.mkdir(parents=True,exist_ok=True);captions_ass(caps['captions'],work/'captions.ass',dur)
 # Force resource names local to the filter working directory, avoiding filter escaping.
 font=find_font();need(font,'Chinese font required');shutil.copyfile(font,work/'font.ttc')
 from PIL import Image,ImageDraw,ImageFont
 header=Image.new('RGBA',(1080,172),(245,243,238,255));d=ImageDraw.Draw(header)
 d.text((44,29),spec.get('series','口播')+' / 内容理解与实践',font=ImageFont.truetype(font,24),fill='#6b776f')
 d.text((42,79),spec.get('topic','口播视频'),font=ImageFont.truetype(font,44),fill='#243a45')
 if draft:d.text((870,30),'制作预览',font=ImageFont.truetype(font,23),fill='#a55e47')
 header.save(work/'header.png')
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-threads','1','-i',str(cam),'-i',str(audio)]
 for s in plan['shots']:cmd+=['-threads','1','-i',str(renders/(s['id']+'.mp4'))]
 cmd+=['-loop','1','-i',str(work/'header.png')]
 fg=[f'color=c=0xf5f3ee:s=1080x1440:r=30:d={dur}[bg]',f'[0:v]crop={w}:{h}:{x}:{y},setsar=1,split=2[cb][cs]','[cb]scale=1000:900:force_original_aspect_ratio=decrease,pad=1000:900:(ow-iw)/2:(oh-ih)/2:color=0xf5f3ee[big]','[bg][big]overlay=40:172:shortest=1[b0]']
 prev='b0'
 for i,s in enumerate(plan['shots']):
  a,b=s['start_frame']/30,s['end_frame']/30;fg.append(f'[{i+2}:v]setpts=PTS-STARTPTS+{a}/TB[art{i}]');fg.append(f'[{prev}][art{i}]overlay=40:172:eof_action=pass:repeatlast=0:enable=\'gte(t,{a})*lt(t,{b})\'[b{i+1}]');prev=f'b{i+1}'
 en='+'.join(f"gte(t,{s['start_frame']/30})*lt(t,{s['end_frame']/30})" for s in plan['shots'])
 fg+=['[cs]scale=240:300:force_original_aspect_ratio=decrease,pad=240:300:(ow-iw)/2:(oh-ih)/2:color=0xf5f3ee[small]',f'[{prev}][small]overlay=44:1104:enable=\'{en}\'[withface]',f'[withface][{len(plan["shots"])+2}:v]overlay=0:0:shortest=1,ass=captions.ass:fontsdir=.[out]']
 (work/'filters.txt').write_text(';\n'.join(fg));cmd+=['-filter_complex_threads','2','-filter_complex_script','filters.txt','-map','[out]','-map','1:a:0','-c:v','libx264','-threads','2','-preset','fast','-crf','19','-c:a','copy','-frames:v',str(plan['duration_frames']),'-t',str(dur),'-movflags','+faststart',str(output)]
 write(work/'command.json',cmd);subprocess.run(cmd,cwd=work,check=True)
 final=probe(output);v=next(s for s in final['streams'] if s['codec_type']=='video');a=next(s for s in final['streams'] if s['codec_type']=='audio')
 need(int(v['nb_read_frames'])==plan['duration_frames'],'export frame count failed');need(abs(float(a['duration'])-dur)<.06 and abs(float(v['duration'])-dur)<.04,'export duration failed')
 subprocess.run(['ffmpeg','-v','error','-i',str(output),'-f','null','-'],check=True)
 h1,h2=pcm_hash(audio),pcm_hash(output);need(h1==h2,'export changed the edited voice track')
 times={0,round(dur-.1,2)}
 for s in plan['shots']:
  a,b=s['start_frame']/30,s['end_frame']/30;times.update([max(0,a-1/30),a,(a+b)/2,b-1/30,min(dur-1/30,b)])
 frames=[]
 for i,t in enumerate(sorted(times)):
  dest=work/f'final-{i:02}.jpg';subprocess.run(['ffmpeg','-v','error','-nostdin','-n','-ss',str(t),'-i',str(output),'-frames:v','1',str(dest)],check=True);frames.append({'time':t,'file':dest.name})
 result={'version':'3.0.0','draft':draft,'file':str(output),'sha256':digest(output),'duration':dur,'frames':plan['duration_frames'],'size':[v['width'],v['height']],'audio_decoded_pcm_equal':True,'audio_pcm_sha256':h2,'full_decode':True,'ear_review':'not performed','proof_frames':frames,'final_visual_review':'pending'}
 write(output.with_suffix('.qa.json'),result);print(json.dumps(result,ensure_ascii=False))
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('plan',type=Path);p.add_argument('--renders',required=True,type=Path);p.add_argument('--master',required=True,type=Path);p.add_argument('--out',required=True,type=Path);p.add_argument('--review',type=Path);p.add_argument('--draft',action='store_true');a=p.parse_args();compose(a.plan,a.renders,a.master,a.out,a.review,a.draft)
if __name__=='__main__':
 try:main()
 except (ValueError,OSError,KeyError,TypeError,subprocess.CalledProcessError) as e:sys.exit('FAIL: '+str(e))
