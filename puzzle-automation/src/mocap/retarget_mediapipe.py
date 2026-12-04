#!/usr/bin/env python3
"""Retarget MediaPipe Pose 33-landmark JSON to Brain Arena 3D rig keyframes."""
import argparse
import json
import math
from pathlib import Path

LANDMARKS = {
    "nose": 0,
    "left_shoulder": 11, "right_shoulder": 12,
    "left_elbow": 13, "right_elbow": 14,
    "left_wrist": 15, "right_wrist": 16,
    "left_hip": 23, "right_hip": 24,
    "left_knee": 25, "right_knee": 26,
    "left_ankle": 27, "right_ankle": 28,
}
JOINTS = ("upperArm.L","lowerArm.L","upperArm.R","lowerArm.R",
          "upperLeg.L","lowerLeg.L","upperLeg.R","lowerLeg.R","spine","head")

def clamp(v, low, high):
    return max(low, min(high, v))

def point(landmarks, index):
    if isinstance(landmarks, dict):
        item = landmarks.get(str(index), landmarks.get(index))
    else:
        item = landmarks[index] if index < len(landmarks) else None
    if not isinstance(item, dict):
        return None
    visibility = float(item.get("visibility", item.get("presence", 1.0)))
    if visibility < 0.35:
        return None
    return (float(item.get("x", 0.0)), float(item.get("y", 0.0)), visibility)

def segment_angle(a, b):
    if a is None or b is None:
        return 0.0
    dx, dy = b[0] - a[0], b[1] - a[1]
    return clamp(math.atan2(dx, dy), -2.25, 2.25)

def wrap_angle(value):
    while value > math.pi: value -= math.pi * 2
    while value < -math.pi: value += math.pi * 2
    return value

def get_landmarks(frame):
    raw = frame.get("landmarks")
    if raw is None and isinstance(frame.get("pose_landmarks"), dict):
        raw = frame["pose_landmarks"].get("landmark")
    if raw is None and isinstance(frame.get("pose_landmarks"), list):
        raw = frame["pose_landmarks"]
    if isinstance(raw, dict) and "landmark" in raw:
        raw = raw["landmark"]
    return raw or []

def retarget_frame(frame):
    lm = get_landmarks(frame)
    p = {name: point(lm, index) for name, index in LANDMARKS.items()}
    bones = {}

    for side, label in (("left","L"),("right","R")):
        shoulder, elbow, wrist = p[f"{side}_shoulder"], p[f"{side}_elbow"], p[f"{side}_wrist"]
        hip, knee, ankle = p[f"{side}_hip"], p[f"{side}_knee"], p[f"{side}_ankle"]

        upper_arm = segment_angle(shoulder, elbow)
        lower_arm = segment_angle(elbow, wrist)
        upper_leg = segment_angle(hip, knee)
        lower_leg = segment_angle(knee, ankle)

        bones[f"upperArm.{label}"] = [0.0, 0.0, upper_arm]
        bones[f"lowerArm.{label}"] = [0.0, 0.0, wrap_angle(lower_arm - upper_arm)]
        bones[f"upperLeg.{label}"] = [0.0, 0.0, upper_leg]
        bones[f"lowerLeg.{label}"] = [0.0, 0.0, wrap_angle(lower_leg - upper_leg)]

    left_shoulder, right_shoulder = p["left_shoulder"], p["right_shoulder"]
    left_hip, right_hip = p["left_hip"], p["right_hip"]
    nose = p["nose"]
    if left_shoulder and right_shoulder:
        shoulder_mid_x = (left_shoulder[0] + right_shoulder[0]) / 2
        shoulder_tilt = math.atan2(right_shoulder[1] - left_shoulder[1],
                                   right_shoulder[0] - left_shoulder[0])
        bones["spine"] = [0.0, 0.0, clamp(-shoulder_tilt, -0.45, 0.45)]
        bones["head"] = [
            0.0,
            clamp(((nose[0] - shoulder_mid_x) * 1.8), -0.48, 0.48) if nose else 0.0,
            clamp(-shoulder_tilt * 0.35, -0.22, 0.22)
        ]
    else:
        bones["spine"] = [0.0,0.0,0.0]
        bones["head"] = [0.0,0.0,0.0]

    confidence = [v[2] for v in p.values() if v is not None]
    return {"bones": bones, "confidence": round(sum(confidence)/len(confidence),4) if confidence else 0.0}

def smooth_frames(frames, alpha=0.42):
    previous = None
    result = []
    for frame in frames:
        current = frame["bones"]
        if previous is None:
            smoothed = {k:list(v) for k,v in current.items()}
        else:
            smoothed = {
                name: [previous[name][i] * (1-alpha) + current[name][i] * alpha for i in range(3)]
                for name in current
            }
        result.append({**frame, "bones":smoothed})
        previous = smoothed
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",required=True)
    parser.add_argument("--out",required=True)
    parser.add_argument("--fps",type=int,default=30)
    args=parser.parse_args()

    source=json.loads(Path(args.input).read_text(encoding="utf-8"))
    raw_frames=source.get("frames",[])
    if not raw_frames:
        raise SystemExit("Input must contain a non-empty frames array.")
    frames=[]
    for index, raw in enumerate(raw_frames):
        pose=retarget_frame(raw)
        frames.append({"t":round(index/args.fps,4),**pose})
    frames=smooth_frames(frames)
    result={
        "format":"brain-arena-motion-v1",
        "source":"mediapipe-pose-33",
        "fps":args.fps,
        "duration":round(len(frames)/args.fps,3),
        "jointNames":list(JOINTS),
        "frames":frames
    }
    target=Path(args.out)
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(result,separators=(",",":")),encoding="utf-8")
    print(f"Retargeted {len(frames)} MediaPipe frames into {len(JOINTS)} rig joint tracks.")

if __name__=="__main__":
    main()
