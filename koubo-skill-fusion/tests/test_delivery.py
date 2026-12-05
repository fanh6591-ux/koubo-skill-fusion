import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]

class DeliveryContractTests(unittest.TestCase):
    def test_single_entry_exposes_available_commands(self):
        entry = ROOT / 'koubo.py'
        self.assertTrue(entry.is_file(), 'No runnable single entry koubo.py')
        result = subprocess.run([sys.executable, str(entry), '--help'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        for command in ['doctor', 'demo', 'paper', 'analyze', 'apply', 'finalize', 'director', 'compose', 'delivery-check']:
            self.assertIn(command, result.stdout)

    def test_doctor_core_is_machine_readable_and_does_not_claim_all_engines(self):
        entry = ROOT / 'koubo.py'
        self.assertTrue(entry.is_file(), 'No runnable doctor entry')
        result = subprocess.run([sys.executable, str(entry), 'doctor', '--profile', 'core', '--json'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report['profile'], 'core')
        self.assertTrue(report['ready'])
        self.assertFalse(report['all_external_engines_verified'])

    def test_missing_named_tools_are_not_sold_as_integrated(self):
        file = ROOT / 'capabilities.json'
        self.assertTrue(file.is_file(), 'No capabilities manifest')
        items = {c['id']: c for c in json.loads(file.read_text())['capabilities']}
        self.assertNotIn('chatcut', items)
        self.assertNotIn('qiaomu-design', items)
        self.assertNotIn('capwise', items)
        self.assertEqual(items['kid-papercraft']['status'], 'prompt-handoff-sample')
        self.assertEqual(items['paper-local']['engine'], 'original-python-pillow')

if __name__ == '__main__':
    unittest.main()
