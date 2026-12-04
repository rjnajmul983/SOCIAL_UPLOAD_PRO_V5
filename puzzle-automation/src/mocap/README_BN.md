# Brain Arena Motion Capture — বাংলা গাইড

Phase 8-এ দুটি আলাদা ধাপ আছে:

1. `capture_mediapipe.py` — নিজের রেকর্ড করা ভিডিও থেকে MediaPipe Pose-এর 33টি body landmark বের করে।
2. `retarget_mediapipe.py` — landmark-গুলোকে Brain Arena-এর Three.js skeleton bone rotation-এ রূপান্তর করে।

## Local video থেকে motion capture

```bash
python -m pip install -r requirements-mocap.txt
python src/mocap/capture_mediapipe.py \
  --input input/host-performance.mp4 \
  --out output/pose-landmarks.json \
  --fps 30 \
  --max-seconds 25
```

ভিডিওতে পুরো শরীর, দুই হাত এবং দুই পা যতটা সম্ভব দৃশ্যমান রাখুন। স্থির ক্যামেরা, পর্যাপ্ত আলো এবং পরিষ্কার ব্যাকগ্রাউন্ড ভালো ফল দেয়।

## Pose-কে 3D rig-এ রূপান্তর

```bash
python src/mocap/retarget_mediapipe.py \
  --input output/pose-landmarks.json \
  --out output/motion-track.json \
  --fps 30
```

## Render-এ প্রয়োগ

```bash
node src/render/render-day.mjs \
  --input output/episodes.json \
  --output output/videos \
  --motion-track output/motion-track.json
```

`--motion-track` না দিলে আগের procedural acting cues চলবে। Track দিলে retargeted shoulder, elbow, hip, knee, spine ও head rotations procedural acting-এর উপর blend হবে। একই track ঐ render run-এর চারটি episode-এ প্রয়োগ হবে; episode-specific capture চাইলে চারটি আলাদা run-এ আলাদা track দিন।

## Input format

`capture_mediapipe.py`-এর JSON-এ প্রতি frame-এ 33টি landmark থাকে। প্রতিটি landmark-এ normalized `x`, `y`, `z`, `visibility` এবং `presence` থাকে। `retarget_mediapipe.py` সরাসরি এই format গ্রহণ করে।

## সীমাবদ্ধতা

- এটি body-pose retargeting; finger-level hand capture বা facial motion capture নয়।
- Camera angle, occlusion, loose clothing এবং landmark confidence অনুযায়ী ফল বদলাতে পারে।
- MediaPipe capture optional এবং local/offline; cloud daily render-এ MediaPipe install বাধ্যতামূলক নয়।
- এটি একটি rig retargeter, full production motion-capture cleanup suite নয়। Generated track ব্যবহারের আগে preview দেখে পরীক্ষা করুন।
