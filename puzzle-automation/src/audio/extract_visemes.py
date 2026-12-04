#!/usr/bin/env python3
"""Build a 30fps phoneme-informed viseme track from dialogue text and the final voice WAV.

Phoneme timing is estimated from eSpeak IPA and fitted to each synthesized line's
measured duration. The waveform gates silence and refines mouth intensity. This is
not a neural forced aligner; see the Phase 8 documentation for its accuracy limits.
"""
import argparse
import array
import json
import math
import re
import shutil
import statistics
import subprocess
import sys
import wave
from pathlib import Path

SHAPES = {
    "REST": {"open": 0.035, "wide": 0.32, "round": 0.04, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "MBP":  {"open": 0.008, "wide": 0.55, "round": 0.0, "press": 1.0, "lower": 0.0, "tongue": 0.0},
    "FV":   {"open": 0.16, "wide": 0.28, "round": 0.0, "press": 0.0, "lower": 0.82, "tongue": 0.0},
    "TH":   {"open": 0.19, "wide": 0.38, "round": 0.0, "press": 0.0, "lower": 0.08, "tongue": 0.75},
    "AA":   {"open": 0.82, "wide": 0.18, "round": 0.0, "press": 0.0, "lower": 0.0, "tongue": 0.05},
    "EE":   {"open": 0.25, "wide": 0.92, "round": 0.0, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "IH":   {"open": 0.20, "wide": 0.72, "round": 0.0, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "OH":   {"open": 0.43, "wide": 0.12, "round": 0.78, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "OO":   {"open": 0.15, "wide": 0.035, "round": 1.0, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "SH":   {"open": 0.13, "wide": 0.12, "round": 0.82, "press": 0.0, "lower": 0.0, "tongue": 0.0},
    "KG":   {"open": 0.17, "wide": 0.30, "round": 0.04, "press": 0.0, "lower": 0.0, "tongue": 0.12},
    "L":    {"open": 0.23, "wide": 0.48, "round": 0.0, "press": 0.0, "lower": 0.0, "tongue": 0.58},
}

VOWELS = set("ɑɐɒæɓɛɜɞɘəɪɨɵɔœɶʌʊʉɯɤeøɐaiuoy")
STRESS = "ˈˌːˑ"

def read_pcm(path):
    with wave.open(str(path), "rb") as wav:
        channels, width, rate = wav.getnchannels(), wav.getsampwidth(), wav.getframerate()
        raw = wav.readframes(wav.getnframes())
    if width != 2:
        raise RuntimeError(f"Expected 16-bit PCM WAV, received {width * 8}-bit")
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

def fallback_graphemes(text):
    """Deterministic English grapheme fallback when eSpeak is unavailable."""
    words = re.findall(r"[a-z']+", text.lower())
    result = []
    digraphs = [
        ("tch", "SH"), ("ch", "SH"), ("sh", "SH"), ("zh", "SH"),
        ("th", "TH"), ("ph", "FV"), ("wh", "OO"), ("ng", "KG"),
        ("oo", "OO"), ("ou", "OH"), ("ow", "OH"), ("oa", "OH"),
        ("ee", "EE"), ("ea", "EE"), ("ai", "EE"), ("ay", "EE"),
        ("igh", "EE"), ("oi", "OH"), ("oy", "OH"),
        ("ck", "KG"), ("qu", "KG")
    ]
    singles = {
        "a":"AA","e":"EE","i":"IH","o":"OH","u":"OO",
        "p":"MBP","b":"MBP","m":"MBP","f":"FV","v":"FV",
        "s":"SH","z":"SH","j":"SH","c":"KG","k":"KG","g":"KG",
        "q":"KG","t":"L","d":"L","n":"L","l":"L","r":"L",
        "w":"OO","y":"EE","h":"AA","x":"KG"
    }
    for word_index, word in enumerate(words):
        i = 0
        while i < len(word):
            found = False
            for spelling, viseme in digraphs:
                if word.startswith(spelling, i):
                    result.append((spelling, viseme, word_index, 0.95))
                    i += len(spelling)
                    found = True
                    break
            if found:
                continue
            ch = word[i]
            if ch in singles:
                result.append((ch, singles[ch], word_index, 0.85 if singles[ch] in ("AA","EE","IH","OH","OO") else 0.65))
            i += 1
        if word_index < len(words) - 1:
            result.append((" ", "REST", word_index, 0.38))
    return result, "grapheme-fallback"

def classify_ipa(token):
    original = token
    token = token.replace("ˈ", "").replace("ˌ", "")
    long = "ː" in token or "ˑ" in token
    token = token.replace("ː", "").replace("ˑ", "")
    if not token:
        return []
    lower = token.lower()

    diphthongs = [
        ("aɪ", ("AA", "EE")), ("ɑɪ", ("AA", "EE")),
        ("eɪ", ("EE", "EE")), ("ɛɪ", ("EE", "EE")),
        ("ɔɪ", ("OH", "EE")), ("oɪ", ("OH", "EE")),
        ("aʊ", ("AA", "OO")), ("ɑʊ", ("AA", "OO")),
        ("əʊ", ("OH", "OO")), ("oʊ", ("OH", "OO")),
    ]
    for spelling, pair in diphthongs:
        if lower.startswith(spelling):
            return [(pair[0], 0.92), (pair[1], 0.72)]

    if lower.startswith(("tʃ", "dʒ", "ʃ", "ʒ", "s", "z")):
        return [("SH", 0.82)]
    if lower.startswith(("p", "b", "m")):
        return [("MBP", 0.72)]
    if lower.startswith(("f", "v")):
        return [("FV", 0.78)]
    if lower.startswith(("θ", "ð")):
        return [("TH", 0.8)]
    if lower.startswith(("k", "g", "ŋ", "x", "ɡ")):
        return [("KG", 0.72)]
    if lower.startswith(("w", "u", "ʊ", "ʉ")):
        return [("OO", 1.28 if long else 1.0)]
    if lower.startswith(("j", "i", "ɪ", "ɨ", "y")):
        return [("EE" if lower.startswith(("i", "j", "y")) else "IH", 1.28 if long else 1.0)]
    if lower.startswith(("ɑ", "æ", "ʌ", "a", "ɒ")):
        return [("AA", 1.3 if long else 1.05)]
    if lower.startswith(("ɔ", "o", "ɵ", "ɐ")):
        return [("OH", 1.28 if long else 1.0)]
    if lower.startswith(("ɛ", "e", "ə", "ɜ", "ɘ")):
        return [("EE", 1.18 if long else 0.86)]
    if lower.startswith(("t", "d", "n", "l", "r", "ɹ")):
        return [("L", 0.7)]
    if lower.startswith("h"):
        return [("AA", 0.62)]
    if lower.startswith(("ʔ", " ")):
        return [("REST", 0.35)]
    if any(ch in VOWELS for ch in lower):
        return [("AA", 0.9)]
    return [("REST", 0.32)]

def phonemize(text, engine, voice):
    if not engine:
        return fallback_graphemes(text)
    cmd = [engine, "--ipa", "--sep=|", "-q", "-v", voice, text]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=12)
        if result.returncode != 0 or not result.stdout.strip():
            return fallback_graphemes(text)
        tokens = []
        words = result.stdout.strip().split()
        for word_index, word in enumerate(words):
            pieces = [p for p in word.split("|") if p]
            for piece in pieces:
                for viseme, weight in classify_ipa(piece):
                    tokens.append((piece, viseme, word_index, weight))
            if word_index < len(words) - 1:
                tokens.append((" ", "REST", word_index, 0.32))
        if tokens:
            return tokens, Path(engine).name
    except (OSError, subprocess.TimeoutExpired):
        pass
    return fallback_graphemes(text)

def energy_frames(samples, rate, fps, count):
    hop = max(1, round(rate / fps))
    raw = []
    for frame in range(count):
        chunk = samples[frame * hop:(frame + 1) * hop]
        if not chunk:
            raw.append(0.0)
            continue
        raw.append(math.sqrt(sum(float(x) * x for x in chunk) / len(chunk)) / 32768.0)
    nonzero = sorted(v for v in raw if v > 0.0005)
    p95 = nonzero[min(len(nonzero) - 1, int((len(nonzero) - 1) * 0.95))] if nonzero else 0.0
    threshold = max(0.0025, p95 * 0.065)
    normalized = [min(1.0, v / max(0.001, p95 * 0.72)) for v in raw]
    return raw, normalized, threshold

def build_events(lines, engine, voice, fps):
    events = []
    methods = set()
    for line_index, line in enumerate(lines):
        text = str(line.get("text", "")).strip()
        start = max(0.0, float(line.get("start", 0.0)))
        duration = max(0.04, float(line.get("actual_duration", line.get("duration", 0.0))))
        if not text:
            continue
        tokens, method = phonemize(text, engine, voice)
        methods.add(method)
        total_weight = sum(max(0.15, token[3]) for token in tokens) or 1.0
        cursor = start
        for symbol, viseme, word_index, weight in tokens:
            length = duration * max(0.15, weight) / total_weight
            events.append({
                "start": round(cursor, 4),
                "end": round(cursor + length, 4),
                "phoneme": symbol,
                "viseme": viseme,
                "word": int(word_index),
                "line": int(line_index)
            })
            cursor += length
    return events, sorted(methods)

def make_frames(events, energy, duration, fps, threshold):
    count = int(round(duration * fps))
    frames = []
    event_index = 0
    previous = dict(SHAPES["REST"])
    event_viseme = "REST"
    for index in range(count):
        t = (index + 0.5) / fps
        while event_index < len(events) and t >= events[event_index]["end"]:
            event_index += 1
        current = events[event_index] if event_index < len(events) and events[event_index]["start"] <= t < events[event_index]["end"] else None
        rms = energy[index] if index < len(energy) else 0.0
        norm = max(0.0, min(1.0, rms))
        active = rms > threshold
        if current and active:
            event_viseme = current["viseme"]
            target = dict(SHAPES.get(event_viseme, SHAPES["REST"]))
            # Keep the viseme identity while letting actual waveform energy soften the jaw.
            target["open"] *= max(0.22, 0.48 + 0.52 * norm)
            if event_viseme == "MBP":
                target["open"] = 0.008
        else:
            event_viseme = "REST"
            target = dict(SHAPES["REST"])
        # 30fps coarticulation smoothing; closure for M/B/P remains crisp.
        smoothing = 0.78 if event_viseme == "MBP" else 0.66
        frame = {key: round(previous[key] * (1 - smoothing) + target[key] * smoothing, 4) for key in SHAPES["REST"]}
        frame.update({"v": event_viseme, "energy": round(norm, 4), "active": bool(active)})
        frames.append(frame)
        previous = {key: frame[key] for key in SHAPES["REST"]}
    return frames

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--timeline", required=True)
    parser.add_argument("--voice-manifest", required=True)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--voice", default=None, help="Optional eSpeak voice override")
    args = parser.parse_args()

    samples, rate = read_pcm(args.input)
    duration = len(samples) / rate
    count = int(round(duration * args.fps))
    _, energy, threshold = energy_frames(samples, rate, args.fps, count)

    manifest = json.loads(Path(args.voice_manifest).read_text(encoding="utf-8"))
    timeline = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    character = str(manifest.get("character", "professor"))
    voice = args.voice or ("en-sc" if character == "detective" else "en-us")
    manifest_lines = manifest.get("lines", [])
    if not manifest_lines:
        manifest_lines = [
            {"start": line.get("start", 0), "text": line.get("text", ""),
             "actual_duration": float(line.get("end", 0)) - float(line.get("start", 0))}
            for line in timeline.get("voiceLines", [])
        ]

    engine = shutil.which("espeak-ng") or shutil.which("espeak")
    events, methods = build_events(manifest_lines, engine, voice, args.fps)
    frames = make_frames(events, energy, duration, args.fps, threshold)
    result = {
        "format": "brain-arena-visemes-v1",
        "fps": args.fps,
        "duration": round(duration, 3),
        "method": "phoneme-informed text timing + waveform-gated coarticulation (approximate)",
        "phonemizer": methods or ["grapheme-fallback"],
        "phonemeVoice": voice,
        "phonemeCount": len([e for e in events if e["viseme"] != "REST"]),
        "events": events,
        "frames": frames
    }
    target = Path(args.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Built {len(frames)} viseme frames from {len(events)} phoneme events at {args.fps}fps; phonemizer={methods}")

if __name__ == "__main__":
    main()
