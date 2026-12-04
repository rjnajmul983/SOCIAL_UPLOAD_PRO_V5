# Phase 8 QA Report

## Implemented
- 12 phoneme-informed viseme classes with IPA phonemization and duration fitting
- Voice waveform gating and coarticulation smoothing at 30fps
- Three.js upper/lower lip meshes, tongue, mouth cavity and jaw blend controls
- Automatic blink and expression-aware facial movement
- MediaPipe Pose video extraction script (optional local dependency)
- MediaPipe 33-landmark to Three.js rig retargeter
- Optional `--motion-track` renderer integration
- Per-episode viseme and motion metadata in `manifest.json`
- Phase 8 standalone preview builder with synthetic demonstration tracks
- Existing 25-second, 1080×1920, 30fps, music/SFX, no-spoiler and WebGL fail-closed behavior retained

## Automated checks
- Full Node regression suite: **35/35 passed** (Phase 1–8).
- JavaScript syntax checks passed for the Three.js engine, renderer and standalone preview builder.
- Python compile checks passed for the viseme extractor, MediaPipe video capture and MediaPipe retargeter.
- One-episode audio smoke test passed: puzzle generation, original music/SFX, English eSpeak voice, 750-frame amplitude track and 750-frame phoneme-informed viseme track (144 phoneme events, 119 non-rest phonemes).

The Phase 8 tests cover:
- Synthetic voice WAV -> IPA -> viseme frames
- MBP/FV/SH and vowel viseme generation
- Facial rig viseme controls and auto blink
- Renderer data injection and optional motion-track path
- MediaPipe landmark retargeting to all supported rig joints
- Optional video capture and preview integration

## Accuracy and production boundaries
- Phoneme-to-viseme timestamps are estimated from IPA token weights and each generated line's measured duration; waveform energy gates silence. This is not neural forced alignment and is not guaranteed to match every TTS voice exactly.
- MediaPipe video capture is optional and local. The daily cloud workflow does not install the heavy optional MediaPipe package.
- The supplied sample preview motion track is synthetic demonstration data, not captured human motion.
- The MediaPipe capture script was syntax-checked but the optional `mediapipe`/OpenCV packages were not installed here; the landmark retargeter was runtime-tested using synthetic 33-point pose input.
- The retargeter handles torso/head/arms/legs, not fingers or facial motion capture.

## Render verification
The local `npm install` attempt was interrupted by the execution environment's 60-second limit, so the Three.js bundle and standalone HTML preview were not built in this session. The GitHub validation workflow installs the declared dependencies and builds the preview. Source tests do not prove visual quality of final WebGL MP4s. The first GitHub Actions daily workflow run must use `dry_run=true`. Inspect all four MP4 files and `manifest.json`; confirm `characterRenderer` is `three-webgl`, `visemeFrames` is populated, and motion capture is either `procedural-acting` or the expected capture source. Do not enable automatic public publishing until the actual MP4s and audio synchronization are reviewed.
