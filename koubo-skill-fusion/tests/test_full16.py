import unittest,tempfile,json,sys,copy
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from bootstrap_full16 import load_lock,IDS
from plan_video import validate
class Full16Contract(unittest.TestCase):
 def setUp(self):
  self.lock=load_lock();self.plan={'schema':'koubo-native-director/3','fps':30,'duration_frames':300,'content_analysis':'这一段说明理解技术有助于认识能力边界，再明确需求定义，保持原话限定和转折。','engine_assessment':[{'id':x['id'],'selected':x['id']=='seecode','reason':'这一段按原文关系选用关系图，其余路线没有适合的内容。'} for x in self.lock['engines']],'shots':[{'id':'test','engine':'seecode','start_frame':30,'end_frame':150,'source_quote':'理解技术','purpose':'解释关系','focus':'能力边界','visible_change':{'before':'一个节点','after':'三个连通节点'},'visual_checks':['中文标签没有遮挡','连接关系符合原话']} ]}
 def test_exact_required_set(self):self.assertEqual({x['id'] for x in self.lock['engines']},IDS)
 def test_missing_package_lock_fails(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'bad.json';v=copy.deepcopy(self.lock);v['engines'].pop();p.write_text(json.dumps(v))
   with self.assertRaises(ValueError):load_lock(p)
 def test_short_pin_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'bad.json';v=copy.deepcopy(self.lock);v['engines'][0]['commit']='main';p.write_text(json.dumps(v))
   with self.assertRaises(ValueError):load_lock(p)
 def test_content_contract_valid(self):validate(self.plan,{'captions':[{'start':1,'end':2,'text':'理解技术'}]})
 def test_unrelated_quote_rejected(self):
  with self.assertRaises(ValueError):validate(self.plan,{'captions':[{'start':1,'end':2,'text':'完全不同的原文'}]})
 def test_missing_engine_assessment(self):
  self.plan['engine_assessment'].pop()
  with self.assertRaises(ValueError):validate(self.plan)
 def test_unselected_engine(self):
  self.plan['shots'][0]['engine']='machine'
  with self.assertRaises(ValueError):validate(self.plan)
 def test_static_same_state_rejected(self):
  self.plan['shots'][0]['visible_change']['after']='一个节点'
  with self.assertRaises(ValueError):validate(self.plan)
 def test_kid_cannot_claim_native_video(self):
  for x in self.plan['engine_assessment']:x['selected']=x['id']=='kid-papercraft'
  self.plan['shots'][0]['engine']='kid-papercraft'
  with self.assertRaises(ValueError):validate(self.plan)
if __name__=='__main__':unittest.main()
