#!/usr/bin/env python3
"""Generate original instrumental cinematic music and subtle quiz sound effects.
No speech, TTS, vocals, commercial samples, or external audio assets are used.
"""
import argparse
import json
import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 22050
DURATION = 25.0
SAMPLE_COUNT = int(SAMPLE_RATE * DURATION)
TAU = 2.0 * math.pi


def clamp(value, low=-0.96, high=0.96):
    return max(low, min(high, value))


def write_stereo_wav(path, left, right):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for l_value, r_value in zip(left, right):
            # Soft saturation catches rare peaks before AAC encoding.
            l_value = math.tanh(l_value * 1.08)
            r_value = math.tanh(r_value * 1.08)
            frames.extend(struct.pack("<hh", int(clamp(l_value) * 32767), int(clamp(r_value) * 32767)))
        wav.writeframes(frames)


def write_mono_wav(path, samples):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for sample in samples:
            frames.extend(struct.pack("<h", int(clamp(math.tanh(sample * 1.04)) * 32767)))
        wav.writeframes(frames)


def add_piano(left, right, start, duration, frequency, volume=0.08, pan=0.0):
    begin = max(0, int(start * SAMPLE_RATE))
    count = min(int(duration * SAMPLE_RATE), SAMPLE_COUNT - begin)
    if count <= 0:
        return
    left_gain = math.sqrt((1.0 - max(-0.95, min(0.95, pan))) * 0.5) * 1.42
    right_gain = math.sqrt((1.0 + max(-0.95, min(0.95, pan))) * 0.5) * 1.42
    phase = 0.0
    for index in range(count):
        local = index / SAMPLE_RATE
        attack = min(1.0, local / 0.012)
        envelope = attack * math.exp(-4.8 * local)
        phase += TAU * frequency / SAMPLE_RATE
        tone = (
            math.sin(phase)
            + 0.34 * math.sin(phase * 2.01 + 0.12)
            + 0.13 * math.sin(phase * 3.98 + 0.3)
            + 0.045 * math.sin(phase * 6.03)
        ) * envelope * volume
        left[begin + index] += tone * left_gain
        right[begin + index] += tone * right_gain


def music(theme, kind):
    # A gentle minor-to-hopeful cinematic progression, built from synthesized
    # felt-piano notes and warm detuned string-like pads.
    progressions = [
        (146.83, (146.83, 174.61, 220.00)),  # Dm
        (116.54, (116.54, 146.83, 174.61)),  # Bb
        (87.31, (87.31, 110.00, 130.81)),    # F
        (130.81, (130.81, 164.81, 196.00)),  # C
    ]
    # Rotate the opening chord by puzzle sequence for subtle variety.
    offset = (max(1, int(theme)) - 1) % len(progressions)
    chords = progressions[offset:] + progressions[:offset]
    left = [0.0] * SAMPLE_COUNT
    right = [0.0] * SAMPLE_COUNT
    beat_seconds = 0.5
    arpeggio_notes = []
    for bar in range(4):
        chord_notes = chords[bar][1]
        for step, note in enumerate((chord_notes[1], chord_notes[2], chord_notes[0] * 2, chord_notes[2] * 2)):
            arpeggio_notes.append((bar * 6.25 + step * beat_seconds, note, (-0.32, 0.28, -0.12, 0.38)[step]))
    # A sparse, warm piano motif gives the music an emotional but uplifting arc.
    melody = [
        (0.75, 440.00), (2.55, 523.25), (4.2, 587.33),
        (6.7, 523.25), (8.45, 493.88), (10.25, 440.00),
        (12.2, 392.00), (14.0, 440.00), (15.25, 587.33),
        (17.0, 659.25), (19.1, 587.33), (21.1, 523.25),
        (23.0, 659.25),
    ]
    for start, frequency, pan in arpeggio_notes:
        add_piano(left, right, start, 1.05, frequency, 0.055, pan)
    for index, (start, frequency) in enumerate(melody):
        add_piano(left, right, start, 1.65, frequency, 0.052 if start < 15 else 0.064, (-0.22 if index % 2 == 0 else 0.22))

    for sample in range(SAMPLE_COUNT):
        t = sample / SAMPLE_RATE
        chord_index = min(3, int(t / 6.25))
        chord = chords[chord_index][1]
        # Soft string pad: fundamental + restrained upper partials and detune.
        pad_l = 0.0
        pad_r = 0.0
        for note_index, frequency in enumerate(chord):
            phase = TAU * frequency * t
            pad_l += math.sin(phase) + 0.16 * math.sin(TAU * (frequency * 1.003) * t)
            pad_r += math.sin(phase + 0.012) + 0.16 * math.sin(TAU * (frequency * 0.997) * t)
        pad_l *= 0.014
        pad_r *= 0.014
        bass = math.sin(TAU * chords[chord_index][0] * 0.5 * t) * 0.021
        # A very quiet shimmer keeps the background cinematic without competing
        # with the on-screen question or countdown.
        shimmer = math.sin(TAU * 1174.66 * t) * 0.0032 + math.sin(TAU * 1567.98 * t) * 0.0018
        swell = 0.82 + 0.12 * math.sin(TAU * t / 18.0)
        reveal_lift = 1.0 + (0.13 * math.exp(-((t - 16.0) / 2.2) ** 2))
        fade_in = min(1.0, t / 1.1)
        fade_out = min(1.0, max(0.0, (DURATION - t) / 1.8))
        gain = swell * reveal_lift * fade_in * fade_out
        left[sample] += (pad_l + bass + shimmer) * gain * 3.5
        right[sample] += (pad_r + bass + shimmer * 0.92) * gain * 3.5
    return left, right


def add_tone(samples, start, length, f0, f1=None, volume=0.18, kind="sine"):
    begin = max(0, int(start * SAMPLE_RATE))
    count = min(int(length * SAMPLE_RATE), SAMPLE_COUNT - begin)
    if count <= 0:
        return
    f1 = f0 if f1 is None else f1
    phase = 0.0
    for index in range(count):
        progress = index / max(1, count - 1)
        envelope = min(1.0, progress * 18.0) * ((1.0 - progress) ** 1.8)
        frequency = f0 + (f1 - f0) * progress
        phase += TAU * frequency / SAMPLE_RATE
        if kind == "noise":
            value = random.uniform(-1.0, 1.0)
        elif kind == "bell":
            value = math.sin(phase) + 0.34 * math.sin(phase * 2.01) + 0.12 * math.sin(phase * 3.02)
        elif kind == "soft":
            value = 0.76 * math.sin(phase) + 0.20 * math.sin(phase * 0.5)
        else:
            value = math.sin(phase)
        samples[begin + index] += value * envelope * volume


def sound_for_cue(samples, cue, seed):
    time = float(cue.get("time", 0))
    cue_type = cue.get("type", "")
    if cue_type == "intro_whoosh" or cue_type == "outro_whoosh":
        add_tone(samples, time, 0.48, 150, 1050, 0.11, "noise")
        add_tone(samples, time + 0.06, 0.35, 330, 660, 0.09, "soft")
    elif cue_type in ("intro_chime", "question_pop"):
        add_tone(samples, time, 0.48, 660, 990, 0.13, "bell")
        add_tone(samples, time + 0.09, 0.42, 880, 1320, 0.09, "bell")
    elif cue_type == "timer_start":
        add_tone(samples, time, 0.22, 520, 760, 0.08, "soft")
    elif cue_type == "countdown_tick":
        add_tone(samples, time, 0.12, 880, 720, 0.075, "soft")
    elif cue_type == "final_tick":
        add_tone(samples, time, 0.20, 1100, 680, 0.13, "soft")
        add_tone(samples, time + 0.07, 0.22, 660, 520, 0.10, "bell")
    elif cue_type in ("answer_reveal", "answer_chime"):
        base = 15.0 if cue_type == "answer_reveal" else time
        add_tone(samples, base, 0.65, 523.25, 659.25, 0.16, "bell")
        add_tone(samples, base + 0.10, 0.62, 659.25, 784.0, 0.13, "bell")
        add_tone(samples, base + 0.20, 0.72, 783.99, 987.77, 0.10, "bell")
    elif cue_type == "sparkle":
        random.seed(seed + int(time * 100))
        for index in range(4):
            add_tone(samples, time + index * 0.055, 0.20, 1250 + index * 130, 1700 + index * 150, 0.045, "bell")
    elif cue_type in ("outro_chime", "end_chime"):
        for index, frequency in enumerate((523.25, 659.25, 783.99)):
            add_tone(samples, time + index * 0.10, 0.48, frequency, frequency * 1.005, 0.095, "bell")


def sfx(theme, kind, timeline):
    seed = int(theme) * 991 + sum(ord(char) for char in kind)
    random.seed(seed)
    samples = [0.0] * SAMPLE_COUNT
    for cue in timeline.get("audioCues", []):
        sound_for_cue(samples, cue, seed)
    return samples


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--theme", type=int, default=1)
    parser.add_argument("--kind", default="logic")
    parser.add_argument("--timeline", default="src/render/timeline.json")
    parser.add_argument("--out", default="output/audio")
    args = parser.parse_args()
    timeline = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    if abs(float(timeline.get("duration", 0)) - DURATION) > 0.001:
        raise SystemExit(f"Timeline duration must be exactly {DURATION:.0f} seconds.")
    output = Path(args.out)
    left, right = music(args.theme, args.kind)
    write_stereo_wav(output / "music.wav", left, right)
    effects = sfx(args.theme, args.kind, timeline)
    write_mono_wav(output / "sfx.wav", effects)
    print(f"Generated {DURATION:.0f}s original emotional instrumental BGM and {len(timeline.get('audioCues', []))} synchronized SFX cues; no voice track.")


if __name__ == "__main__":
    main()
