"""Check the final artifact and the explicit post-composite visual review."""
import argparse,json,sys
from pathlib import Path
from director import read,write,need,digest
FIELDS={'speaker_crop','subtitle_legibility','effect_boundaries','no_duplicate_subtitles','requested_effects_visible'}
def check(video,review):
 video=Path(video).resolve();qa=read(video.with_suffix('.qa.json'));r=read(review)
 need(qa.get('draft') is False,'draft cannot pass final delivery')
 need(qa.get('sha256')==r.get('sha256')==digest(video),'final file changed after QA/review')
 need(qa.get('audio_decoded_pcm_equal') is True and qa.get('full_decode') is True,'technical checks incomplete')
 need(r.get('verdict')=='pass' and r.get('reviewer'),'final visual reviewer has not passed the video')
 need(all(r.get('checks',{}).get(k) is True for k in FIELDS),'a final visual check is missing')
 proof=qa.get('proof_frames',[]);need({x['file'] for x in proof}<={x['file'] for x in r.get('inspected_frames',[])},'all final sampled boundaries must be inspected')
 indexed={x['file']:x for x in r.get('inspected_frames',[])};work=video.with_suffix('.work')
 for e in proof:
  f=work/e['file'];need(f.is_file() and digest(f)==indexed[e['file']].get('sha256'),'final evidence changed')
 need(isinstance(r.get('notes'),str) and len(r['notes'])>=30,'final review needs concrete observations')
 return {'passed':True,'video_sha256':digest(video),'frames':qa['frames'],'audio_pcm_equal':True,'ear_review':qa.get('ear_review','not performed'),'visual_reviewer':r['reviewer']}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--video',required=True,type=Path);p.add_argument('--review',required=True,type=Path);a=p.parse_args();print(json.dumps(check(a.video,a.review),ensure_ascii=False,indent=2))
if __name__=='__main__':
 try:main()
 except (ValueError,OSError,KeyError,TypeError) as e:sys.exit('FAIL: '+str(e))
