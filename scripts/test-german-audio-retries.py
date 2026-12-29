"""Regression for a provider response that contains only part of a paid-by-character batch."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("audio", Path(__file__).with_name("german-audio.py"))
audio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audio)


class AudioRetries(unittest.TestCase):
    def test_partial_response_retries_only_missing_clips(self):
        items = [("one", ("voice", "eins")), ("two", ("voice", "zwei"))]
        calls = []
        frame = bytes.fromhex("fff344c4") + bytes(92)
        def partial(batch, store):
            calls.append([key for key, _ in batch])
            (store / (batch[0][0] + ".mp3")).write_bytes(frame * 2)
            if len(calls) == 1:
                raise audio.TemporaryAudioError()
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(audio, "generate_batch", partial), patch.object(audio.time, "sleep") as sleep:
                audio.generate_with_retries(items, Path(directory))
                sleep.assert_called_once_with(15)
        self.assertEqual(calls, [["one", "two"], ["two"]])

    def test_device_speech_is_excluded_from_the_remote_recording_inventory(self):
        parser = audio.ArticlePhrases()
        parser.feed(
            '<p data-learn-de data-learn-device-speech '
            'data-learn-spoken="von 10 Uhr bis 14 Uhr">Zeitangabe</p>'
            '<p data-learn-de>Guten Morgen.</p>'
        )
        self.assertEqual(parser.phrases, [("standard", "Guten Morgen.")])

    def test_monthly_limit_is_final(self):
        with patch.object(audio, "generate_batch", side_effect=audio.MonthlyLimitReached()) as generate:
            with self.assertRaises(audio.MonthlyLimitReached):
                audio.generate_with_retries([("one", ("voice", "eins"))], Path("."))
            generate.assert_called_once()


if __name__ == "__main__":
    unittest.main()
