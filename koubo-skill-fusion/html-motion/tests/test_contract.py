"""Privacy and overwrite failures that could damage source/previous deliverables."""
import copy
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import build_html

BASE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('manifest',BASE/'scripts/manifest.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)


class ContractTests(unittest.TestCase):
    def setUp(self):
        self.story=json.loads((BASE/'examples/story.public.json').read_text())

    def test_private_projection_and_input_immutability(self):
        self.story['source']['kind']='video'
        self.story['source']['private_evidence']=['/private/secret-source.mp4','/private/observation.md']
        original=copy.deepcopy(self.story)
        public=module.public_projection(self.story)
        self.assertEqual(self.story,original)
        self.assertNotIn('private',json.dumps(public))
        self.assertNotIn('secret-source',json.dumps(public))
        module.validate(public,public=True)
        with self.assertRaises(ValueError):module.validate(self.story,public=True)

    def test_public_rejects_even_empty_evidence(self):
        self.story['source']['private_evidence']=[]
        with self.assertRaises(ValueError):module.validate(self.story,public=True)

    def test_scene_reference_and_id_integrity(self):
        self.story['article']['sections'][0]['scene_id']='missing-scene'
        with self.assertRaises(ValueError):module.validate(self.story)
        self.setUp();self.story['scenes'][0]['id']=self.story['scenes'][1]['id']
        with self.assertRaises(ValueError):module.validate(self.story)
        self.setUp();self.story['article']['sections'][1]['scene_id']=self.story['article']['sections'][0]['scene_id']
        with self.assertRaises(ValueError):module.validate(self.story)

    def test_unknown_engine_and_incompatible_labels_fail(self):
        self.story['scenes'][0]['kind']='pretend-full-video'
        with self.assertRaises(ValueError):module.validate(self.story)
        self.setUp();self.story['scenes'][0]['labels']['sheets']=['one','two','three','four']
        with self.assertRaises(ValueError):module.validate(self.story)
        self.setUp();self.story['scenes'][0]['labels']['unknown']='would otherwise be silently ignored'
        with self.assertRaises(ValueError):module.validate(self.story)

    def test_source_urls_cannot_be_smuggled_as_field(self):
        self.story['source']['url']='https://source.invalid/original.mp4'
        with self.assertRaises(ValueError):module.validate(self.story)

    def test_atomic_json_preserves_existing(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'existing.json';p.write_bytes(b'KEEP')
            with self.assertRaises(FileExistsError):module.atomic_json(p,{},False)
            self.assertEqual(p.read_bytes(),b'KEEP')
            self.assertEqual(list(Path(tmp).iterdir()),[p])
            module.atomic_json(p,{'updated':True},True)
            self.assertEqual(json.loads(p.read_text()),{'updated':True})

    @unittest.skipUnless(shutil.which('node'),'node required')
    def test_export_existing_output_and_sidecars_refused_before_browser(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/'scene.mp4'
            for suffix in ('','.receipt.json','.evidence'):
                target=Path(str(out)+suffix)
                if suffix=='.evidence':target.mkdir();(target/'keep').write_bytes(b'KEEP')
                else:target.write_bytes(b'KEEP')
                result=subprocess.run(['node',str(BASE/'scripts/export_frames.mjs'),'--html',str(Path(tmp)/'missing.html'),'--selector','[data-paper-scene]','--out',str(out)],capture_output=True,text=True)
                self.assertNotEqual(result.returncode,0)
                self.assertIn('Refusing existing output',result.stderr)
                if target.is_dir():self.assertEqual((target/'keep').read_bytes(),b'KEEP');shutil.rmtree(target)
                else:self.assertEqual(target.read_bytes(),b'KEEP');target.unlink()

    def test_html_publish_has_assets_but_never_private_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'private.json';output=Path(tmp)/'public'
            self.story['source']['private_evidence']=['/private/DONT-PUBLISH.mp4']
            source.write_text(json.dumps(self.story))
            build_html.build(source,output)
            self.assertEqual(set(p.name for p in output.iterdir()),{'index.html','article.fragment.html','manifest.json','paper-motion.css','paper-motion.js'})
            for p in output.iterdir():self.assertNotIn('DONT-PUBLISH',p.read_text())
            original={p.name:p.read_bytes() for p in output.iterdir()}
            with self.assertRaises(FileExistsError):build_html.build(source,output)
            source.write_text('{bad json')
            with self.assertRaises(ValueError):build_html.build(source,output,True)
            self.assertEqual(original,{p.name:p.read_bytes() for p in output.iterdir()})

    def test_html_cannot_replace_input_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'private.json';source.write_text(json.dumps(self.story))
            with self.assertRaises(ValueError):build_html.build(source,Path(tmp),True)
            self.assertTrue(source.exists())

    def test_public_scenes_have_no_playback_controls(self):
        with tempfile.TemporaryDirectory() as tmp:
            for example in ['story.public.json','feedback.story.json']:
                output=Path(tmp)/example
                build_html.build(BASE/'examples'/example,output)
                body=(output/'article.fragment.html').read_text()
                self.assertNotIn('<button',body)
                self.assertNotIn('<video',body)
                self.assertNotIn('type="range"',body)
                if example=='feedback.story.json':
                    self.assertIn('data-kind="feedback"',body)
                    for edge in ['link-in','link-fail','link-retry','link-pass']:
                        self.assertIn('data-part="'+edge+'"',body)

    def test_jobs_follow_article_order_and_are_silent(self):
        self.story['article']['sections'].reverse()
        jobs=module.export_jobs(self.story)
        self.assertEqual(jobs['audio'],'none')
        self.assertEqual([j['scene_id'] for j in jobs['jobs']],[s['scene_id'] for s in self.story['article']['sections']])

if __name__=='__main__':unittest.main()
