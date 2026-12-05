import copy
import math
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from autopilot_timeline import make_timeline, remap_captions, srt_text


class TimelineSafetyTests(unittest.TestCase):
    def setUp(self):
        self.transcript = {"segments": [
            {"start": 0.4, "end": 1.4, "text": "你好", "words": [
                {"start": 0.4, "end": 0.8, "text": "你"},
                {"start": 0.9, "end": 1.4, "text": "好"}]},
            {"start": 4.2, "end": 5.4, "text": "字幕同步", "words": [
                {"start": 4.2, "end": 4.7, "text": "字幕"},
                {"start": 4.8, "end": 5.4, "text": "同步"}]}]}
        self.silences = [{"start": 2, "end": 4}]
        self.cut = {"start": 2.2, "end": 3.8, "kind": "silence", "confidence": 0.99,
                    "reason": "Measured and listened-to silence"}

    def timeline(self, cuts):
        return make_timeline({"source_duration": 6, "cuts": cuts}, self.transcript, self.silences, 180)

    def test_deleted_silence_moves_later_speech_by_exact_same_amount(self):
        result = self.timeline([self.cut])
        self.assertEqual(result["duration_frames"], 132)
        caps = remap_captions(self.transcript, result)["captions"]
        self.assertAlmostEqual(caps[0]["start"], 0.4)
        self.assertAlmostEqual(caps[1]["start"], 2.6)
        self.assertAlmostEqual(caps[1]["end"], 3.8)
        self.assertEqual("".join(c["text"] for c in caps), "你好字幕同步")

    def test_no_edits_preserves_all_source_frames_and_words(self):
        result = self.timeline([])
        self.assertEqual(result["duration_frames"], 180)
        self.assertEqual(result["keep"][0]["source_end"], 6)
        self.assertEqual(remap_captions(self.transcript, result)["captions"][1]["start"], 4.2)

    def test_falsely_labelled_speech_as_silence_is_rejected(self):
        self.silences = [{"start": 0, "end": 6}]
        with self.assertRaisesRegex(ValueError, "speech"):
            self.timeline([{**self.cut, "start": 0.3, "end": 1.5}])

    def test_even_high_confidence_cannot_cut_a_word_in_half(self):
        with self.assertRaisesRegex(ValueError, "splits"):
            self.timeline([{**self.cut, "start": 0.6, "end": 1.5, "kind": "retake", "evidence": "repeated"}])

    def test_retakes_require_listening_evidence(self):
        with self.assertRaisesRegex(ValueError, "evidence"):
            self.timeline([{**self.cut, "start": 0.3, "end": 1.5, "kind": "retake"}])

    def test_whole_retaken_phrase_disappears_from_captions(self):
        result = self.timeline([{**self.cut, "start": 0.3, "end": 1.5, "kind": "retake", "evidence": "heard repeat"}])
        caps = remap_captions(self.transcript, result)["captions"]
        self.assertEqual([c["text"] for c in caps], ["字幕同步"])
        self.assertAlmostEqual(caps[0]["start"], 3.0)

    def test_uncertain_deletion_rejected(self):
        with self.assertRaisesRegex(ValueError, "uncertain"):
            self.timeline([{**self.cut, "confidence": 0.8}])

    def test_overlapping_deletions_rejected(self):
        with self.assertRaisesRegex(ValueError, "Overlapping"):
            self.timeline([self.cut, {**self.cut, "start": 2.5, "end": 3.5}])

    def test_stale_plan_wrong_source_duration_rejected(self):
        with self.assertRaisesRegex(ValueError, "duration"):
            make_timeline({"source_duration": 7, "cuts": []}, self.transcript, self.silences, 180)

    def test_nonfinite_or_boolean_timestamps_rejected(self):
        for invalid in (math.nan, math.inf, True):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                self.timeline([{**self.cut, "start": invalid}])

    def test_no_word_times_cannot_cut_through_sentence(self):
        for s in self.transcript["segments"]:
            s.pop("words")
        with self.assertRaisesRegex(ValueError, "splits"):
            self.timeline([{**self.cut, "start": 0.85, "end": 1.5, "kind": "filler", "evidence": "heard filler"}])

    def test_frame_rounding_does_not_remove_extra_material(self):
        cut = {**self.cut, "start": 2.205, "end": 3.795}
        result = self.timeline([cut])
        self.assertGreaterEqual(result["cuts"][0]["start"], cut["start"])
        self.assertLessEqual(result["cuts"][0]["end"], cut["end"])

    def test_silence_must_leave_edge_handles(self):
        with self.assertRaisesRegex(ValueError, "100 ms"):
            self.timeline([{**self.cut, "start": 2, "end": 4}])

    def test_input_data_is_not_mutated(self):
        original = copy.deepcopy(self.transcript)
        remap_captions(self.transcript, self.timeline([self.cut]))
        self.assertEqual(original, self.transcript)

    def test_srt_uses_output_times_and_preserves_chinese(self):
        text = srt_text(remap_captions(self.transcript, self.timeline([self.cut]))["captions"])
        self.assertIn("00:00:02,600 --> 00:00:03,800", text)
        self.assertIn("字幕同步", text)


if __name__ == "__main__":
    unittest.main()
