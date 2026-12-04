
> **Phase 4 update:** The earlier answer-reveal scene is superseded. Published videos now stop at the comment CTA and never show the correct answer or explanation. See `PHASE_4_VOICE_AUDIO_NO_SPOILERS_BN.md`.


# Phase 3 — Cinematic Cartoon Show Engine

## Delivered in source
- Four episode visual worlds: Neon Lab, Space, Jungle and Mystery.
- Deterministic particle field generated from each puzzle fingerprint.
- Burst/ring accents at intro, puzzle entrance, comment CTA and outro.
- Character-specific body/head motion polish, eye gaze states, robot chest lights, detective magnifier glow and mascot detail lighting.
- Puzzle-kind-specific acting reactions for number, visual, pattern, hidden-grid, riddle and logic puzzles.
- Animated token entrances and staggered hidden-object grid cells.
- Shared `timeline.json` drives the 25-second scene phases and the procedural audio cue schedule.
- Procedural music varies by episode slot and puzzle type; original synthesized sound cues are aligned to the same scene timeline.
- Locked vertical composition is retained: no camera cuts or moving camera.

## Episode metadata
Every generated episode now includes:
- `theme`: one of `neon-lab`, `space`, `jungle`, `mystery`
- `showStyle`: `cinematic-cartoon`
- `camera`: `locked-vertical`

## Audio cue map
The shared timeline schedules intro, puzzle, thinking, five countdown ticks, final tick, comment CTA, outro and sparkle cues. The audio generator synthesizes these from oscillators; it does not use third-party songs or samples.

## Validation
Run:
```bash
npm test
python -m py_compile src/audio/generate_audio.py
node src/puzzles/generate.mjs --out output/episodes.json
python src/audio/generate_audio.py --theme 1 --kind visual --character detective --timeline src/render/timeline.json --out output/audio-test
```
For the full render, install Chromium for Playwright and FFmpeg, then run `npm run render`. Inspect all four MP4 files before turning on automatic publishing.
