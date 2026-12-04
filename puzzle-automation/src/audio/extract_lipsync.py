#!/usr/bin/env python3
"""Extract a compact 30fps amplitude envelope from the final mono voice WAV."""
import argparse
import array
import json
import math
import statistics
import sys
import wave
from pathlib import Path


def read_mono_pcm(path):
    with wave.open(str(path), "rb") as wav:
        channels = wav.getnchannels()
        width = wav.getsampwidth()
        rate = wav.getframerate()
        raw = wav.readframes(wav.getnframes())
    if width != 2:
        raise RuntimeError(f"Expected normalized 16-bit PCM voice audio, got {width * 8}-bit")
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    if channels > 1:
        mono = array.array("h")
        for i in range(0, len(samples), channels):
            mono.append(sum(samples[i:i + channels]) // channels)
        samples = mono
    return samples, rate


def extract(path, fps):
    samples, rate = read_mono_pcm(path)
    hop = max(1, round(rate / fps))
    values = []
    for start in range(0, len(samples), hop):
        chunk = samples[start:start + hop]
        if not chunk:
            continue
        rms = math.sqrt(sum(float(x) * x for x in chunk) / len(chunk)) / 32768.0
        values.append(rms)

    if not values:
        return []
    sorted_values = sorted(values)
    p95 = sorted_values[min(len(sorted_values) - 1, int((len(sorted_values) - 1) * 0.95))]
    floor = max(0.004, p95 * 0.055)
    ceiling = max(floor + 1e-5, p95)
    normalized = [max(0.0, min(1.0, (v - floor) / (ceiling - floor))) for v in values]

    # Light temporal smoothing avoids a jittery mouth while preserving consonant gaps.
    smoothed = []
    for i in range(len(normalized)):
        window = normalized[max(0, i - 1):min(len(normalized), i + 2)]
        smoothed.append(round(sum(window) / len(window), 4))
    return smoothed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--fps", type=int, default=30)
    args = parser.parse_args()
    frames = extract(Path(args.input), args.fps)
    result = {"fps": args.fps, "duration": round(len(frames) / args.fps, 3), "frames": frames}
    target = Path(args.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Extracted {len(frames)} lip-sync frames at {args.fps} fps")


if __name__ == "__main__":
    main()
