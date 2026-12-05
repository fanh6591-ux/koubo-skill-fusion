import copy,hashlib,json,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
from director import validate,gate,FEATURES,write,digest
class DirectorGateTests(unittest.TestCase):
 def setUp(self):
  self.p={'schema':'koubo-director/2','fps':30,'duration_frames':300,'required_families':['paper-cut'],'min_families':1,'shots':[{'focus':'纸张','visible_change':{'before':'全部原始纸张','after':'筛选后保留的纸张'},'id':'paper','start_frame':0,'end_frame':300,'purpose':'展示筛选过程而非替换标题','source_quote':'资料需要筛选','scene':{'family':'paper-cut','frames':300,'title':'筛选','subtitle':'收集再过滤','eyebrow':'测试','source_note':'合成测试','cues':{'collect':0,'reject':2,'keep':5},'labels':{'input':'许多','filter':'筛选','reject':'去除','output':'留下','rule':'示意'}}}]}
 def test_unchanged_visual_contract_fails(self):
  self.p['shots'][0]['visible_change']={'before':'卡片','after':'卡片'};self.assertRaises(ValueError,validate,self.p)
 def test_required_effect_cannot_disappear(self):
  self.p['required_families']=['character-action'];self.assertRaises(ValueError,validate,self.p)
 def test_same_family_does_not_count_twice(self):
  self.p['min_families']=2;self.assertRaises(ValueError,validate,self.p)
 def test_cut_timeline_overlap_is_rejected(self):
  s=copy.deepcopy(self.p['shots'][0]);s['id']='two';self.p['shots'].append(s);self.assertRaises(ValueError,validate,self.p)
 def test_outside_timeline_is_rejected(self):
  self.p['shots'][0]['end_frame']=301;self.assertRaises(ValueError,validate,self.p)
 def test_scene_duration_is_not_silently_stretched(self):
  self.p['shots'][0]['scene']['frames']=299;self.assertRaises(ValueError,validate,self.p)
 def test_cues_must_be_finite_and_in_scene(self):
  for bad in [float('nan'),float('inf'),-1,10]:
   with self.subTest(bad=bad):
    self.p['shots'][0]['scene']['cues']['keep']=bad;self.assertRaises(ValueError,validate,self.p)
 def test_label_omission_fails(self):
  del self.p['shots'][0]['scene']['labels']['output'];self.assertRaises(ValueError,validate,self.p)
 def fixture(self,d):
  plan=d/'plan.json';write(plan,self.p);clip=d/'paper.mp4';clip.write_bytes(b'test-only-not-media');h=digest(clip)
  frames=d/'paper-frames';frames.mkdir();proofs=[]
  for n in ['0.png','100.png','299.png']:
   f=frames/n;f.write_bytes(n.encode());proofs.append({'path':str(f),'sha256':digest(f)})
  write(d/'render-manifest.json',{'schema':'koubo-render/2','plan_sha256':digest(plan),'shots':[{'id':'paper','sha256':h}]})
  write(str(clip)+'.receipt.json',{'sha256':h,'meta':{'durationFrames':300},'unique_frame_hashes':150,'on_twos':True,'deterministic':True,'proofs':proofs})
  review={'schema':'koubo-review/2','plan_sha256':digest(plan),'reviewer':'unit-test-fixture','shots':[{'id':'paper','sha256':h,'observed_family':'paper-cut','verdict':'pass','features':{k:True for k in FEATURES['paper-cut']},'evidence':['0.png','100.png','299.png'],'notes':'Synthetic receipt only for mutation tests; this is not an actual visual approval.'}]}
  r=d/'review.json';write(r,review);return plan,r,review
 def test_gate_requires_explicit_review(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);j['shots'][0]['verdict']='pending';write(r,j);self.assertRaises(ValueError,gate,p,d,r)
 def test_gate_rejects_palette_substitution(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);j['shots'][0]['observed_family']='kinetic-type';write(r,j);self.assertRaises(ValueError,gate,p,d,r)
 def test_gate_rejects_missing_texture(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);j['shots'][0]['features']['paper_texture']=False;write(r,j);self.assertRaises(ValueError,gate,p,d,r)
 def test_gate_invalidates_changed_video(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);(d/'paper.mp4').write_bytes(b'changed');self.assertRaises(ValueError,gate,p,d,r)
 def test_gate_invalidates_changed_frame(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);(d/'paper-frames/100.png').write_bytes(b'changed');self.assertRaises(ValueError,gate,p,d,r)
 def test_gate_invalidates_changed_contract(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);self.p['shots'][0]['purpose']='改变了叙事目标，需要重新检查';write(p,self.p);self.assertRaises(ValueError,gate,p,d,r)
 def test_complete_receipt_contract(self):
  with tempfile.TemporaryDirectory() as t:
   d=Path(t);p,r,j=self.fixture(d);self.assertTrue(gate(p,d,r)['passed'])
if __name__=='__main__':unittest.main()
