#!/usr/bin/env python3
"""Strict validation for the Bengali IQ short-video output."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

EXPECTED_WIDTH = 1080
EXPECTED_HEIGHT = 1920
EXPECTED_DURATION = 25.0
EXPECTED_FPS = 30.0


def probe(file):
    raw = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration:stream=codec_type,width,height,r_frame_rate,avg_frame_rate,codec_name,sample_rate,channels,duration",
        "-of", "json", str(file)
    ], text=True)
    return json.loads(raw)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--directory", default="output/videos")
    args = parser.parse_args()
    files = sorted(Path(args.directory).glob("*.mp4"))
    if not files:
        raise SystemExit("No MP4 files found.")

    errors = []
    for file in files:
        data = probe(file)
        streams = data.get("streams", [])
        video = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
        audio = next((stream for stream in streams if stream.get("codec_type") == "audio"), None)
        duration = float(data.get("format", {}).get("duration", 0))
        video_duration = float((video or {}).get("duration", duration))
        audio_duration = float((audio or {}).get("duration", duration))
        try:
            numerator, denominator = (video or {}).get("avg_frame_rate", "0/1").split("/", 1)
            fps = float(numerator) / max(1.0, float(denominator))
        except Exception:
            fps = 0.0
        checks = [
            (video is not None, "missing video stream"),
            (audio is not None, "missing audio stream"),
            (video and video.get("width") == EXPECTED_WIDTH and video.get("height") == EXPECTED_HEIGHT,
             f"wrong resolution: {(video or {}).get('width')}x{(video or {}).get('height')}"),
            (abs(duration - EXPECTED_DURATION) <= 0.20, f"container duration is {duration:.3f}s, expected 25s"),
            (abs(video_duration - EXPECTED_DURATION) <= 0.20, f"video duration is {video_duration:.3f}s, expected 25s"),
            (abs(audio_duration - EXPECTED_DURATION) <= 0.20, f"audio duration is {audio_duration:.3f}s, expected 25s"),
            (abs(video_duration - audio_duration) <= 0.12, f"audio/video mismatch: {abs(video_duration-audio_duration):.3f}s"),
            (video and video.get("codec_name") == "h264", "video codec is not H.264"),
            (audio and audio.get("codec_name") == "aac", "audio codec is not AAC"),
            (audio and int(audio.get("channels", 0)) == 2, "audio is not stereo"),
            (audio and int(audio.get("sample_rate", 0)) == 44100, "audio sample rate is not 44100 Hz"),
            (abs(fps - EXPECTED_FPS) <= 0.05, f"video frame rate is {fps:.3f}, expected 30 fps"),
        ]
        failed = [message for ok, message in checks if not ok]
        if failed:
            errors.append((file.name, failed))
        else:
            print(f"PASS {file.name}: 1080x1920, 25.00s, 30fps, H.264 + stereo AAC; A/V sync OK")

    if errors:
        for name, issues in errors:
            print(f"FAIL {name}: {', '.join(issues)}")
        sys.exit(1)
    if len(files) != 4:
        raise SystemExit(f"Expected exactly 4 MP4 files; found {len(files)}.")
    print(f"All {len(files)} Bengali IQ MP4 files passed strict validation.")


if __name__ == "__main__":
    main()
