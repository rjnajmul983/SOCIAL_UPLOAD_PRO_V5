#!/usr/bin/env python3
import argparse, json, subprocess, sys
from pathlib import Path

def probe(file):
    raw=subprocess.check_output([
        "ffprobe","-v","error","-show_entries",
        "format=duration:stream=codec_type,width,height,r_frame_rate,codec_name",
        "-of","json",str(file)
    ],text=True)
    return json.loads(raw)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--directory",default="output/videos")
    args=p.parse_args()
    files=sorted(Path(args.directory).glob("*.mp4"))
    if not files:
        raise SystemExit("No MP4 files found.")
    errors=[]
    for file in files:
        data=probe(file)
        video=next((s for s in data.get("streams",[]) if s.get("codec_type")=="video"),None)
        audio=next((s for s in data.get("streams",[]) if s.get("codec_type")=="audio"),None)
        duration=float(data.get("format",{}).get("duration",0))
        checks=[
            (video is not None,"missing video stream"),
            (audio is not None,"missing audio stream"),
            (video and video.get("width")==1080 and video.get("height")==1920,"wrong resolution"),
            (20 <= duration <= 26,f"duration out of range: {duration:.2f}s"),
            (video and video.get("codec_name")=="h264","video codec is not H.264"),
            (audio and audio.get("codec_name")=="aac","audio codec is not AAC")
        ]
        failed=[message for ok,message in checks if not ok]
        if failed: errors.append((file.name,failed))
        else: print(f"PASS {file.name}: 1080x1920, {duration:.2f}s, H.264 + AAC")
    if errors:
        for name,issues in errors: print(f"FAIL {name}: {', '.join(issues)}")
        sys.exit(1)
    print(f"All {len(files)} MP4 files passed.")

if __name__=="__main__":
    main()
