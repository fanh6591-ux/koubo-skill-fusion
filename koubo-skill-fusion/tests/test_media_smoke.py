"""Real FFmpeg I/O smoke using generated tones, never a claim of ASR accuracy."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg media profile required')
class MediaSmokeTests(unittest.TestCase):
    def test_analyze_apply_and_finalize_preserve_cut_duration_and_audio(self):
        with tempfile.TemporaryDirectory(prefix='koubo-smoke-') as tmp:
            p = Path(tmp)
            def run(args):
                result = subprocess.run(list(map(str,args)),capture_output=True,text=True)
                self.assertEqual(result.returncode,0,result.stderr)
                return result
            run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=320x240:rate=30:duration=6',
                 '-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=6',
                 '-af',"volume=0:enable='not(between(t,0.4,1.4)+between(t,4.2,5.4))'",
                 '-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-c:a','aac',p/'source.mp4'])
            # Synthetic tones are marked with supplied test captions; no recognizer is exercised.
            transcript={'segments':[
                {'start':0.4,'end':1.4,'text':'测试音一','words':[{'start':0.4,'end':1.4,'text':'测试音一'}]},
                {'start':4.2,'end':5.4,'text':'测试音二','words':[{'start':4.2,'end':5.4,'text':'测试音二'}]}]}
            (p/'transcript.json').write_text(json.dumps(transcript))
            cli=[sys.executable,ROOT/'koubo.py']
            run(cli+['analyze',p/'source.mp4','--out',p/'analysis','--transcript',p/'transcript.json'])
            plan={'source_duration':6,'cuts':[{'start':2.2,'end':3.8,'kind':'silence','confidence':.99,'reason':'Generated silent interval'}]}
            (p/'plan.json').write_text(json.dumps(plan))
            run(cli+['apply',p/'analysis',p/'plan.json','--master',p/'master','--title','合成测试'])
            timeline=json.loads((p/'master/timeline-map.json').read_text())
            self.assertEqual(timeline['duration_frames'],132)
            run([sys.executable,ROOT/'scripts/validate_master.py',p/'master'])
            run(cli+['finalize','--video',p/'master/public/camera.mp4','--master',p/'master','--out',p/'final.mp4'])
            meta=json.loads(run(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',p/'final.mp4']).stdout)
            video=next(s for s in meta['streams'] if s['codec_type']=='video')
            self.assertEqual(int(video['nb_read_frames']),132)
            self.assertAlmostEqual(float(video['duration']),4.4,places=2)
            def decoded_hash(file):
                return run(['ffmpeg','-v','error','-i',file,'-map','0:a:0','-f','hash','-hash','sha256','-']).stdout
            self.assertEqual(decoded_hash(p/'final.mp4'),decoded_hash(p/'master/public/audio.m4a'))
            result=subprocess.run(list(map(str,cli+['finalize','--video',p/'master/public/camera.mp4','--master',p/'master','--out',p/'final.mp4'])),capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('already exists',result.stderr)

if __name__ == '__main__': unittest.main()
