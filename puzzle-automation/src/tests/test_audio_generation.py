import json
import subprocess
import tempfile
import unittest
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class AudioGenerationTests(unittest.TestCase):
    def test_original_instrumental_bgm_and_sfx_are_25_seconds_without_voice(self):
        with tempfile.TemporaryDirectory(prefix="bangla-iq-audio-") as directory:
            output = Path(directory)
            subprocess.run([
                "python", str(ROOT / "src/audio/generate_audio.py"),
                "--theme", "1", "--kind", "number",
                "--timeline", str(ROOT / "src/render/timeline.json"),
                "--out", str(output)
            ], check=True, capture_output=True, text=True)
            with wave.open(str(output / "music.wav"), "rb") as music:
                self.assertEqual(music.getnchannels(), 2)
                self.assertEqual(music.getframerate(), 22050)
                self.assertAlmostEqual(music.getnframes() / music.getframerate(), 25.0, places=2)
            with wave.open(str(output / "sfx.wav"), "rb") as sfx:
                self.assertEqual(sfx.getnchannels(), 1)
                self.assertAlmostEqual(sfx.getnframes() / sfx.getframerate(), 25.0, places=2)


if __name__ == "__main__":
    unittest.main()
