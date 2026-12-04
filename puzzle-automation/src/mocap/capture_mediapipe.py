#!/usr/bin/env python3
"""Extract MediaPipe Pose 33 landmarks from a local video for Brain Arena retargeting."""
import argparse
import json
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Local video path, e.g. input/performance.mp4")
    parser.add_argument("--out", required=True)
    parser.add_argument("--fps", type=int, default=30, help="Pose sampling FPS")
    parser.add_argument("--model-complexity", type=int, choices=(0,1,2), default=1)
    parser.add_argument("--max-seconds", type=float, default=25.0)
    args = parser.parse_args()

    try:
        import cv2
        import mediapipe as mp
    except ImportError as exc:
        raise SystemExit(
            "Optional motion-capture packages are missing. Install with: "
            "python -m pip install -r requirements-mocap.txt"
        ) from exc

    source = Path(args.input)
    if not source.is_file():
        raise SystemExit(f"Video not found: {source}")
    cap = cv2.VideoCapture(str(source))
    if not cap.isOpened():
        raise SystemExit(f"Could not open video: {source}")

    source_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    target_fps = max(1, args.fps)
    max_frames = max(1, int(args.max_seconds * target_fps))
    frames = []
    frame_index = 0
    sampled = 0
    next_sample_time = 0.0

    try:
        with mp.solutions.pose.Pose(
            static_image_mode=False,
            model_complexity=args.model_complexity,
            smooth_landmarks=True,
            enable_segmentation=False,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        ) as pose:
            while sampled < max_frames:
                ok, bgr = cap.read()
                if not ok:
                    break
                source_time = frame_index / source_fps
                if source_time + 1e-6 >= next_sample_time:
                    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                    result = pose.process(rgb)
                    landmarks = []
                    if result.pose_landmarks:
                        for point in result.pose_landmarks.landmark:
                            landmarks.append({
                                "x": round(float(point.x), 6),
                                "y": round(float(point.y), 6),
                                "z": round(float(point.z), 6),
                                "visibility": round(float(point.visibility), 5),
                                "presence": round(float(getattr(point, "presence", 1.0)), 5)
                            })
                    # Resample to a fixed target cadence. If the source is slower,
                    # the latest tracked pose is held for the missing target frames.
                    while next_sample_time <= source_time + 1e-6 and sampled < max_frames:
                        frames.append({
                            "timestamp": round(next_sample_time, 4),
                            "landmarks": landmarks
                        })
                        sampled += 1
                        next_sample_time += 1.0 / target_fps
                frame_index += 1
    finally:
        cap.release()

    if not frames:
        raise SystemExit("No video frames were sampled.")
    result = {
        "format": "mediapipe-pose-33-v1",
        "source_video": source.name,
        "source_fps": round(source_fps, 3),
        "fps": target_fps,
        "frames": frames
    }
    target = Path(args.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Extracted {len(frames)} pose frames at {target_fps} fps from {source.name}")

if __name__ == "__main__":
    main()
