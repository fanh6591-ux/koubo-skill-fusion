import copy, json, os, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
import unified as u

class Unified(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.base=Path(self.tmp.name);self.home=self.base/'cache'
  self.patch=patch.object(u,'home_path',return_value=self.home);self.patch.start()
  for e in u.load_lock()['engines']:
   p=self.home/'full16/sources'/e['id'];p.mkdir(parents=True);(p/'SKILL.md').write_text('Test guide for validation boundary')
  self.input=self.base/'稿.txt';self.input.write_text('先检查资料，缺少信息则补充，再检查，满足条件后才交付。')
  self.project=self.base/'project';u.init(self.input,self.project,'text',None)
  self.plan=u.read(ROOT/'examples/unified/article.plan.json');self.plan['source_sha256']=u.sha(self.input)
  self.plan['story']['scenes']=self.plan['story']['scenes'][1:];self.plan['story']['article']['sections']=self.plan['story']['article']['sections'][1:];self.plan['relationships']=[]
  for c in self.plan['skills']:
   c['guide']='SKILL.md';c['guide_sha256']=u.sha(self.home/'full16/sources'/c['id']/'SKILL.md') if c['use']!='skip' else ''
  self.save()
 def save(self):u.write(self.project/'plan.json',self.plan)
 def tearDown(self):self.patch.stop();self.tmp.cleanup()
 def test_default_routing(self):
  q=self.base/'script';result=u.init(self.input,q,'script',None);self.assertEqual(result['target'],'video');self.assertEqual(u.read(q/'plan.json')['narration']['mode'],'required')
  self.assertEqual(u.read(self.project/'project.json')['target'],'html')
 def test_never_overwrite_project(self):
  before=(self.project/'plan.json').read_bytes()
  with self.assertRaises(ValueError):u.init(self.input,self.project,'script',None)
  self.assertEqual((self.project/'plan.json').read_bytes(),before)
 def test_source_change_rejected(self):
  self.input.write_text('已经变更')
  with self.assertRaisesRegex(ValueError,'Input changed'):u.validate(self.project)
 def test_pending_understanding_blocked(self):
  self.plan['review']['status']='pending';self.save()
  with self.assertRaisesRegex(ValueError,'understand/review'):u.validate(self.project)
 def test_missing_skill_reason_blocked(self):
  self.plan['skills'][0]['reason']='';self.save()
  with self.assertRaisesRegex(ValueError,'reasoning'):u.validate(self.project)
 def test_wrong_guide_hash_blocked(self):
  self.plan['skills'][1]['use']='method';self.plan['skills'][1]['guide_sha256']='bad';self.save()
  with self.assertRaisesRegex(ValueError,'hash mismatch'):u.validate(self.project)
 def test_unmapped_scene_blocked(self):
  self.plan['story']['article']['sections'][0]['scene_id']='unknown';self.save()
  with self.assertRaisesRegex(ValueError,'map scenes'):u.validate(self.project)
 def test_audio_required_not_silently_ignored(self):
  self.plan['narration']['mode']='required';self.save()
  with self.assertRaisesRegex(ValueError,'explicitly'):u.validate(self.project)
 def test_private_evidence_not_published(self):
  self.plan['story']['source']['private_evidence']=['/private/secret-source.mp4'];self.save()
  out=self.base/'out';u.build(self.project,out,'html',15,'unused',False)
  content='\n'.join(f.read_text() for f in (out/'public').rglob('*') if f.is_file())
  self.assertNotIn('secret-source',content);self.assertNotIn('<button',content);self.assertNotIn('<video',content)
  self.assertIn('data-kind="feedback"',content)
 def test_plan_change_invalidates_output_review(self):
  out=self.base/'out';u.build(self.project,out,'html',15,'unused',False)
  self.plan['review']['summary']='重新理解了这一段：检查后再交付';self.save()
  with self.assertRaisesRegex(ValueError,'Plan changed'):u.review_output(self.project,out,'实际看过图形与文字',False)
 def test_output_change_invalidates_review(self):
  out=self.base/'out';u.build(self.project,out,'html',15,'unused',False)
  (out/'public/html/index.html').write_text('变更')
  with self.assertRaisesRegex(ValueError,'output changed'):u.review_output(self.project,out,'实际看过图形与文字',False)
 def test_existing_output_preserved(self):
  out=self.base/'out';out.mkdir();(out/'mine.txt').write_text('keep')
  with self.assertRaisesRegex(ValueError,'Output exists'):u.build(self.project,out,'html',15,'unused',False)
  self.assertEqual((out/'mine.txt').read_text(),'keep')
 def test_tts_requires_network_intent(self):
  self.plan['narration']={'mode':'simon-edge','segments':[]}
  with self.assertRaisesRegex(ValueError,'allow-network-tts'):u.narrate(self.plan,self.project,self.base,False)
 def test_native_clip_receipt_must_match(self):
  self.plan['story']['scenes'][0]['video_clip']={'file':'wrong.mp4','sha256':'bad','native_receipt':'receipt.json'}
  u.write(self.project/'receipt.json',{'schema':'koubo-native-run/3','sha256':'bad'});self.save()
  with self.assertRaisesRegex(ValueError,'hash mismatch'):u.validate(self.project)
 def test_public_projection_drops_private_extensions(self):
  story=copy.deepcopy(self.plan['story']);story['private_note']='secret';story['scenes'][0]['video_clip']={'file':'private.mp4'};story['scenes'][0]['private_note']='secret';story['article']['sections'][0]['private_note']='secret'
  public=json.dumps(u.public_story(story));self.assertNotIn('secret',public);self.assertNotIn('private.mp4',public)
 def test_simon_requires_native_guide(self):
  self.plan['narration']={'mode':'simon-edge','segments':[]};self.save()
  with self.assertRaisesRegex(ValueError,'Simon TTS'):u.validate(self.project)
 def test_even_short_audio_overrun_is_rejected(self):
  with self.assertRaisesRegex(ValueError,'shorter than narration'):u.normalized_timing(10,10.08,15)
 def test_native_duration_rounds_up_to_output_frame(self):
  frames,seconds=u.normalized_timing(10.01,10,15)
  self.assertEqual(frames,151);self.assertGreaterEqual(seconds,10.01)
 def test_changed_plan_during_render_never_commits(self):
  original=u.build_html
  def changed(plan,dest):
   result=original(plan,dest);self.plan['review']['summary']='渲染期间修改了计划';self.save();return result
  out=self.base/'out'
  with patch.object(u,'build_html',side_effect=changed),self.assertRaisesRegex(ValueError,'changed during build'):u.build(self.project,out,'html',15,'unused',False)
  self.assertFalse(out.exists())
 def test_added_public_file_rejected(self):
  out=self.base/'out';u.build(self.project,out,'html',15,'unused',False);(out/'public/secret.txt').write_text('private')
  with self.assertRaisesRegex(ValueError,'file set changed'):u.review_output(self.project,out,'实际查看图形文字',False)
 def test_public_symlink_rejected(self):
  out=self.base/'out';u.build(self.project,out,'html',15,'unused',False);(out/'public/linked').symlink_to(self.input)
  with self.assertRaisesRegex(ValueError,'symlinks'):u.review_output(self.project,out,'实际查看图形文字',False)
 def test_nested_native_metadata_rejected(self):
  spec={'type':'flowchart','nodes':[{'id':'a','label':'公开标题','metadata':{'path':'private.txt'}}],'edges':[]}
  with self.assertRaisesRegex(ValueError,'metadata'):u.checked_native_spec(spec)
if __name__=='__main__':unittest.main()
