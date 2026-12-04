#!/usr/bin/env python3
# Original procedural music and punchy, timeline-synchronized SFX.
# No commercial songs, copyrighted samples, or external sound files are used.
import argparse, json, math, random, shutil, struct, subprocess, tempfile, wave
from pathlib import Path

SR = 22050
DURATION = 25.0
N = int(SR * DURATION)

def write_wav(path, samples):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    frames = bytearray()
    for x in samples:
        # Soft saturation prevents harsh digital clipping before the final FFmpeg limiter.
        x = math.tanh(x * 1.10)
        frames.extend(struct.pack("<h", int(max(-1.0, min(1.0, x)) * 32767)))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames)

def music(theme, kind):
    roots = [196.0, 220.0, 174.61, 207.65]
    root = roots[(theme - 1) % len(roots)]
    scale = [1.0, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888]
    notes = [root * x for x in scale]
    samples = [0.0] * N
    beat = 60.0 / (108.0 if kind in ("riddle", "logic") else 114.0)
    for i in range(N):
        t = i / SR
        bar = int(t // (beat * 4))
        chord_root = root * [1.0, 1.26, 1.498, 1.335][bar % 4]
        pad = (
            math.sin(2*math.pi*chord_root*t) +
            0.55*math.sin(2*math.pi*chord_root*1.26*t) +
            0.42*math.sin(2*math.pi*chord_root*1.498*t)
        ) * 0.075
        step = int(t // (beat / 2))
        note = notes[(step + theme) % len(notes)]
        local = t % (beat / 2)
        pluck = math.sin(2*math.pi*note*t) * math.exp(-local*7.0) * 0.105
        bass = math.sin(2*math.pi*(root/2)*t) * 0.048
        pulse = 0.94 + 0.06*math.sin(2*math.pi*1.8*t)
        # Continuous pad + rhythmic plucks across the entire 25-second episode.
        samples[i] = (pad + pluck + bass) * pulse
    fade_in = int(.18 * SR)
    for i in range(fade_in):
        samples[i] *= i / max(1, fade_in)
    # Only a tiny anti-click fade at the very end; music is present throughout the episode.
    fade_out = int(.12 * SR)
    for i in range(N-fade_out, N):
        samples[i] *= max(0, (N-i) / max(1, fade_out))
    return samples

def add_tone(samples, start, length, f0, f1=None, volume=0.25, kind="sine"):
    begin = max(0, int(start * SR))
    count = min(int(length * SR), N - begin)
    if count <= 0: return
    f1 = f0 if f1 is None else f1
    phase = 0.0
    for j in range(count):
        p = j / max(1, count - 1)
        env = min(1.0, p * 20) * ((1-p) ** 1.45)
        freq = f0 + (f1 - f0) * p
        phase += 2 * math.pi * freq / SR
        if kind == "noise":
            sample = random.uniform(-1, 1)
        elif kind == "bell":
            sample = math.sin(phase) + .38 * math.sin(phase * 2.01) + .12 * math.sin(phase*3.02)
        elif kind == "soft":
            sample = .72 * math.sin(phase) + .22 * math.sin(phase * 0.5)
        elif kind == "square":
            sample = 1.0 if math.sin(phase) >= 0 else -1.0
        else:
            sample = math.sin(phase)
        samples[begin+j] += sample * env * volume

def sound_for_cue(samples, cue, kind, character, seed):
    t = float(cue.get("time", 0))
    cue_type = cue.get("type", "")
    if cue_type in ("intro_whoosh","puzzle_whoosh","cta_whoosh","outro_whoosh"):
        add_tone(samples,t,.34,160,1250,.25,"noise")
        add_tone(samples,t+.06,.25,260,780,.13,"soft")
    elif cue_type == "intro":
        add_tone(samples,t,.32,660,990,.24,"bell")
        add_tone(samples,t+.07,.36,880,1320,.16,"bell")
    elif cue_type in ("popup","cta_pop"):
        add_tone(samples,t,.20,780,330,.32,"soft")
        add_tone(samples,t+.025,.12,1250,780,.14,"bell")
    elif cue_type in ("pop","option_pop"):
        add_tone(samples,t,.14,620,150,.32,"soft")
        add_tone(samples,t+.025,.08,1450,900,.12)
    elif cue_type == "puzzle":
        add_tone(samples,t,.34,540,240,.22,"soft")
        add_tone(samples,t+.12,.18,1250,850,.12)
    elif cue_type == "thinking":
        base = 720 if kind in ("pattern","grid") else 610
        add_tone(samples,t,.40,base,base*1.55,.22,"bell")
    elif cue_type in ("tick","countdown_tick"):
        add_tone(samples,t,.15,1150,720,.25,"square")
        add_tone(samples,t+.025,.08,1650,1100,.12)
    elif cue_type == "final_tick":
        add_tone(samples,t,.25,1550,880,.36,"square")
        add_tone(samples,t+.12,.20,980,620,.24,"bell")
    elif cue_type == "sparkle":
        random.seed(seed + int(t*100))
        for j in range(5):
            add_tone(samples,t+j*.045,.22,1250+j*170,1850+j*150,.14,"bell")
    elif cue_type == "cta":
        add_tone(samples,t,.35,480,820,.22,"bell")
    elif cue_type == "outro":
        add_tone(samples,t,.40,523,784,.22,"bell")
        add_tone(samples,t+.12,.45,659,988,.18,"bell")
    elif cue_type == "end_chime":
        for j, freq in enumerate((784,988,1175)):
            add_tone(samples,t+j*.09,.40,freq,freq*1.01,.18,"bell")

def sfx(theme, kind, character, timeline):
    seed = theme * 991 + sum(ord(c) for c in (kind + character))
    random.seed(seed)
    samples = [0.0] * N
    cues = timeline.get("audioCues", [])
    for cue in cues:
        sound_for_cue(samples, cue, kind, character, seed)
    return samples

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--theme",type=int,default=1)
    parser.add_argument("--kind",default="logic")
    parser.add_argument("--character",default="professor")
    parser.add_argument("--timeline",default="src/render/timeline.json")
    parser.add_argument("--out",default="output/audio")
    args=parser.parse_args()
    timeline=json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    out=Path(args.out)
    write_wav(out/"music.wav",music(args.theme,args.kind))
    write_wav(out/"sfx.wav",sfx(args.theme,args.kind,args.character,timeline))
    print(f"Generated continuous {DURATION:.0f}s music + {len(timeline.get('audioCues',[]))} punchy SFX cues")

if __name__=="__main__":
    main()
