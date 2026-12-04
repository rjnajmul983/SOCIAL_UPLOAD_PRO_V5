#!/usr/bin/env python3
"""Generate character dialogue as a 25-second mono WAV.
Preferred: Piper neural TTS with per-character model paths.
Fallback: local eSpeak NG/eSpeak, requiring no paid API or network service.
"""
import argparse, json, math, os, shutil, struct, subprocess, tempfile, wave
from pathlib import Path

SR = 22050
DURATION = 25.0
CHARACTER_STYLE = {
    "professor": {"voice":"en-us", "pitch":54, "speed":205, "piper_length":1.0},
    "brainy": {"voice":"en-us", "pitch":68, "speed":220, "piper_length":0.91},
    "detective": {"voice":"en-sc", "pitch":48, "speed":210, "piper_length":1.04},
    "glitch": {"voice":"en-us", "pitch":38, "speed":220, "piper_length":0.94}
}

def run(args, **kwargs):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kwargs)

def normalize_wav(source, target):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("FFmpeg is required to normalize TTS audio.")
    run([ffmpeg,"-y","-i",str(source),"-ar",str(SR),"-ac","1","-c:a","pcm_s16le",str(target)])

def synthesize_line(text, character, target, tempdir):
    style = CHARACTER_STYLE.get(character, CHARACTER_STYLE["professor"])
    model = os.getenv(f"PIPER_MODEL_{character.upper()}", "").strip()
    piper = os.getenv("PIPER_BIN") or shutil.which("piper")
    if piper and model and Path(model).is_file():
        raw = tempdir / f"{target.stem}-piper.wav"
        proc = subprocess.run(
            [piper,"--model",model,"--length_scale",str(style["piper_length"]),"--output_file",str(raw)],
            input=text, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
        if proc.returncode == 0 and raw.exists():
            normalize_wav(raw,target)
            return "piper-neural"
        raise RuntimeError(f"Piper failed for {character}: {proc.stderr[-600:]}")
    engine = shutil.which("espeak-ng") or shutil.which("espeak")
    if not engine:
        raise RuntimeError("No TTS engine found. Install espeak-ng or configure Piper + a voice model.")
    raw = tempdir / f"{target.stem}-espeak.wav"
    run([engine,"-v",style["voice"],"-s",str(style["speed"]),"-p",str(style["pitch"]),"-a","185","-w",str(raw),text])
    normalize_wav(raw,target)
    return "espeak-fallback"

def read_pcm(path):
    with wave.open(str(path),"rb") as w:
        channels=w.getnchannels()
        width=w.getsampwidth()
        rate=w.getframerate()
        frames=w.readframes(w.getnframes())
    if width != 2:
        raise RuntimeError(f"Expected 16-bit PCM after normalization, got {width*8}-bit")
    vals=struct.unpack("<"+"h"*(len(frames)//2),frames)
    if channels == 2:
        vals=tuple((vals[i]+vals[i+1])//2 for i in range(0,len(vals),2))
    return vals

def write_wav(path, samples):
    out=bytearray()
    for x in samples:
        # Keep voice peaks controlled; final mix has a true peak limiter as well.
        x=math.tanh(x*1.08)
        out.extend(struct.pack("<h",int(max(-1,min(1,x))*32767)))
    with wave.open(str(path),"wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--timeline",default="src/render/timeline.json")
    parser.add_argument("--character",default="professor")
    parser.add_argument("--out",default="output/audio")
    args=parser.parse_args()
    timeline=json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    mixed=[0.0]*int(SR*DURATION)
    manifest=[]
    with tempfile.TemporaryDirectory(prefix="brain-arena-tts-") as temp:
        tempdir=Path(temp)
        for index,line in enumerate(timeline.get("voiceLines",[])):
            text=line.get("text","").strip()
            if not text: continue
            start=float(line.get("start",0))
            wav_path=out/f"voice-line-{index+1:02d}.wav"
            engine=synthesize_line(text,args.character,wav_path,tempdir)
            samples=read_pcm(wav_path)
            offset=max(0,int(start*SR))
            fade=int(.012*SR)
            for j,value in enumerate(samples):
                pos=offset+j
                if pos>=len(mixed): break
                envelope=1.0
                if j<fade: envelope=j/max(1,fade)
                remaining=len(samples)-j
                if remaining<fade: envelope=min(envelope,remaining/max(1,fade))
                mixed[pos]+= (value/32768.0)*0.92*envelope
            manifest.append({
                "start":start,"scheduled_end":float(line.get("end",start)),
                "text":text,"engine":engine,"actual_duration":round(len(samples)/SR,3)
            })
            wav_path.unlink(missing_ok=True)
    write_wav(out/"voice.wav",mixed)
    (out/"voice_manifest.json").write_text(json.dumps({
        "character":args.character,"duration":DURATION,"lines":manifest,
        "engine_summary":sorted(set(x["engine"] for x in manifest))
    },indent=2),encoding="utf-8")
    print(f"Generated {len(manifest)} timed voice lines for {args.character}; engines={sorted(set(x['engine'] for x in manifest))}")

if __name__=="__main__":
    main()
