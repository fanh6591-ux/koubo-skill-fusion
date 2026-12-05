#!/usr/bin/env python3
"""Extract timestamped private evidence with FFmpeg. This tool does not understand video or perform ASR."""
import argparse, hashlib, html, json, math, shutil, subprocess
from pathlib import Path

def sample_times(duration, start=0, end=None, interval=12, at=None, limit=300):
    end = duration if end is None else end
    if not all(math.isfinite(x) for x in [duration,start,end,interval]) or not 0 <= start < end <= duration or interval <= 0:
        raise ValueError('Require finite 0 <= start < end <= duration and interval > 0')
    if at is not None:
        times=sorted(set(at))
        if not times or any(not math.isfinite(t) or not start <= t < end for t in times): raise ValueError('Timestamp outside requested range')
    else:
        count=math.ceil((end-start)/interval)
        if count > limit: raise ValueError('Too many frames; split the video or increase --interval explicitly')
        times=[start+i*interval for i in range(count)]
        last=max(start,end-min(.1,(end-start)/2))
        if last-times[-1] > .1:times.append(last)
    if len(times)>limit: raise ValueError('Too many frames; split the requested range')
    return times

def run(argv):
    return subprocess.run(argv,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True).stdout

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('video');p.add_argument('--output',required=True)
    p.add_argument('--interval',type=float,default=12);p.add_argument('--start',type=float,default=0)
    p.add_argument('--end',type=float);p.add_argument('--at',help='Comma-separated absolute seconds for focused frames')
    p.add_argument('--width',type=int,default=960,help='Evidence preview width; 0 preserves native resolution')
    p.add_argument('--audio',action='store_true',help='Extract private mono 16 kHz WAV for an explicitly selected ASR/listening workflow')
    a=p.parse_args();source=Path(a.video).resolve();out=Path(a.output).resolve()
    if not source.is_file():p.error('Local video file is required')
    if a.width<0 or a.width>4096:p.error('Width must be 0..4096')
    if out.exists():p.error('Use a new output directory; existing evidence is never overwritten')
    for name in ['ffprobe','ffmpeg']:
        if not shutil.which(name):p.error(f'Install {name} on the media-processing machine first')
    probe=json.loads(run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(source)]))
    streams=probe.get('streams',[])
    if not any(s.get('codec_type')=='video' for s in streams):p.error('Input has no video stream')
    video_stream=next(s for s in streams if s.get('codec_type')=='video')
    try: duration=float(video_stream.get('duration',''))
    except (TypeError,ValueError): duration=float(probe['format']['duration'])
    if not math.isfinite(duration) or duration<=0:p.error('Video duration could not be determined')
    end=a.end if a.end is not None else duration
    times=sample_times(duration,a.start,end,a.interval,[float(x) for x in a.at.split(',')] if a.at else None)
    if a.audio and not any(s.get('codec_type')=='audio' for s in streams):p.error('Requested audio but input has no audio stream')
    out.mkdir(parents=True);(out/'frames').mkdir()
    with source.open('rb') as f:sha=hashlib.file_digest(f,'sha256').hexdigest()
    (out/'probe.json').write_text(json.dumps(probe,ensure_ascii=False,indent=2))
    record={'video_name':source.name,'video_sha256':sha,'duration_seconds':duration,'range':[a.start,end],
            'sampling':'explicit timestamps' if a.at else 'uniform overview plus near-end frame',
            'frames':[],'audio':None,'extraction_status':'in_progress','review_status':'not_reviewed',
            'semantic_understanding':False,'transcript_status':'not_generated',
            'timestamp_note':'Requested seek times, not certified exact frame presentation timestamps.'}
    def save(): (out/'evidence.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
    save()
    for index,t in enumerate(times):
        name=f'frames/{index:04d}-{t:010.3f}s.jpg';target=out/name
        cmd=['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-threads','1','-ss',str(t),'-i',str(source),'-map','0:v:0','-frames:v','1','-an','-sn']
        if a.width:cmd+=['-vf',f'scale={a.width}:-2']
        cmd+=['-filter_threads','1','-threads','1','-q:v','3',str(target)]
        run(cmd)
        if not target.exists() or target.stat().st_size==0:raise RuntimeError(f'No frame produced at {t}')
        record['frames'].append({'requested_seconds':t,'file':name,'viewed':False,'observations':''});save()
    if a.audio:
        run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-threads','1','-ss',str(a.start),'-i',str(source),'-t',str(end-a.start),'-map','0:a:0','-vn','-ac','1','-ar','16000',str(out/'audio.wav')])
        record['audio']='audio.wav'
    record['extraction_status']='complete';save()
    gallery='<!doctype html><meta charset="utf-8"><title>Private video evidence</title><style>body{background:#080808;color:#f1f1f1;font:16px sans-serif}figure{margin:24px 0}img{max-width:100%;height:auto}</style><h1>Private video evidence · requires review</h1>'
    for f in record['frames']:
        gallery+=f'<figure><figcaption>{f["requested_seconds"]:.3f}s requested</figcaption><img src="{html.escape(f["file"],quote=True)}"></figure>'
    (out/'contact.html').write_text(gallery)
    print(f'Extracted {len(times)} frames. View them, align the transcript, and record observations; no video understanding or transcription has been performed.')

if __name__=='__main__':main()
