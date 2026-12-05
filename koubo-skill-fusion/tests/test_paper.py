import importlib.util
import json
from pathlib import Path
import sys
import unittest
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))

class PaperTests(unittest.TestCase):
    def module(self):
        self.assertTrue((ROOT / 'scripts/paper_scene.py').is_file(), 'No original paper renderer')
        import paper_scene
        return paper_scene

    def test_missing_scene_and_unreadable_labels_rejected(self):
        m = self.module()
        with self.assertRaises(ValueError): m.validate_scene({})
        good = json.loads((ROOT / 'examples/paper-filter.json').read_text())
        for field, value in [('title','字'*40), ('duration',0), ('duration',float('nan')), ('width',721)]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                m.validate_scene({**good, field:value})

    @unittest.skipUnless(importlib.util.find_spec('PIL'), 'Pillow required for pixel test')
    def test_paper_frame_is_deterministic_and_moves_on_twos(self):
        m = self.module()
        scene = json.loads((ROOT / 'examples/paper-filter.json').read_text())
        painter = m.PaperScene(scene)
        f0 = painter.frame(120).tobytes()
        self.assertEqual(f0, painter.frame(121).tobytes())
        self.assertEqual(f0, m.PaperScene(scene).frame(120).tobytes())
        self.assertNotEqual(f0, painter.frame(122).tobytes())

if __name__ == '__main__': unittest.main()
