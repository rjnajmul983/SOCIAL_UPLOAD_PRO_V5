# Phase 8 — Advanced Facial Animation, Phoneme Visemes & Motion Capture

## 1. Phoneme-informed viseme animation
`src/audio/extract_visemes.py` reads the final generated `voice.wav`, the exact voice text and each synthesized line's measured duration from `voice_manifest.json`.

Pipeline:
1. eSpeak NG/eSpeak converts each dialogue line to IPA phoneme tokens.
2. Phoneme tokens are mapped to 12 visual mouth shapes.
3. The phoneme sequence is fitted to the measured duration of that synthesized line.
4. The final voice waveform gates silence and softens mouth intensity.
5. 30fps frame data is sent to the Three.js facial rig.
6. The renderer blends jaw, mouth, lips and tongue movement to avoid hard pose changes.

Supported visemes:
- REST — neutral mouth
- MBP — closed lips for M/B/P
- FV — lower lip against upper teeth
- TH — tongue-forward dental shape
- AA — open vowel
- EE / IH — wide vowel shapes
- OH / OO — rounded vowel shapes
- SH — rounded narrow shape for S/SH/CH/J
- KG — back-of-mouth consonants
- L — tongue-up liquid consonant approximation

### Accuracy boundary
This is phoneme-informed text timing with waveform-gated coarticulation. It is more expressive than volume-only lip movement, but it is not a neural forced aligner and does not guarantee exact phoneme boundaries for every Piper/eSpeak voice. eSpeak IPA timing is estimated and fitted to each line's actual generated duration. A true phoneme forced aligner or TTS engine that exports phoneme timestamps would be a later accuracy upgrade.

## 2. Facial animation
- Upper/lower lip meshes, tongue and mouth cavity
- Blendable open, wide, round, lip-press, lower-lip and tongue controls
- M/B/P closure is held crisp while other shapes use 30fps coarticulation smoothing
- Automatic blink plus the existing timeline-driven blink cue
- Expression-aware eye/brow movement
- Existing expression, gesture, jaw and eye controls remain backward-compatible

## 3. Optional MediaPipe body motion capture
Two local scripts are included:
- `src/mocap/capture_mediapipe.py`: reads a recorded local video and extracts MediaPipe Pose 33 landmarks
- `src/mocap/retarget_mediapipe.py`: converts those landmarks to Brain Arena rig joint rotations

Install the optional packages:
```bash
python -m pip install -r requirements-mocap.txt
```

Extract landmarks:
```bash
python src/mocap/capture_mediapipe.py \
  --input input/host-performance.mp4 \
  --out output/pose-landmarks.json \
  --fps 30 --max-seconds 25
```

Retarget to the Three.js skeleton:
```bash
python src/mocap/retarget_mediapipe.py \
  --input output/pose-landmarks.json \
  --out output/motion-track.json --fps 30
```

Use the track in rendering:
```bash
node src/render/render-day.mjs \
  --input output/episodes.json \
  --output output/videos \
  --motion-track output/motion-track.json
```

Without `--motion-track`, the existing procedural character acting remains active. When supplied, the track is blended onto upper/lower arms, upper/lower legs, spine and head. A supplied track is reused for every episode in that render invocation; use separate render invocations for different performances.

## 4. Daily pipeline integration
The renderer now:
- creates the legacy amplitude envelope for compatibility/QA
- creates a 30fps viseme JSON for every episode
- verifies that viseme frames were loaded before video capture
- optionally loads a MediaPipe retargeted body track
- writes viseme and motion-capture metadata to `manifest.json`
- retains the existing WebGL fail-closed guard
- preserves 1080×1920, 30fps, 25-second MP4, original music/SFX, English voice and no-spoiler publishing

## 5. Tests
```bash
npm test
node --check src/render/character-3d.js
node --check src/render/render-day.mjs
node --check src/render/build-preview.mjs
python -m compileall -q src
```

The Phase 8 suite tests synthetic PCM-to-viseme extraction, mouth shape vocabulary, render integration, MediaPipe landmark retargeting and the optional capture workflow.

## 6. Preview
After installing npm dependencies:
```bash
npm install
npm run build:3d
npm run preview:3d
```
Open `previews/Brain_Arena_Phase8_Advanced_Facial_Mocap_Preview.html` in Chrome. The preview uses clearly labelled synthetic demo tracks so the facial and body systems can be viewed without a captured video or voice file. It is a visual preview, not a final mixed MP4.

## Known limitations
- MediaPipe capture is optional and runs locally; the cloud daily workflow does not install or require MediaPipe.
- Pose retargeting is body-level. It does not capture fingers or facial landmarks.
- Occlusion and camera framing affect landmark quality.
- The preview uses synthetic demonstration tracks; production uses actual generated dialogue viseme data and only uses motion capture when a track is supplied.
- Final visual MP4 quality still needs a GitHub Actions dry-run and manual inspection on the target platform.
