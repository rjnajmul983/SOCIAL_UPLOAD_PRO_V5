# Phase 7 — True 3D Character & Animation Engine

## Scope
Phase 7 replaces the rendered SVG host with a genuine Three.js/WebGL character stage when WebGL is available. The existing SVG and Phase 6 scene engine remain as fallbacks. Puzzle cards, timeline, audio mixing, no-spoiler rules, publishing and Cloudflare reservation logic are not redesigned in this phase.

## 1. True 3D character models
Four procedural 3D characters are generated locally from Three.js geometry and physically based materials:
- Professor Pixel
- Brainy
- Detective Dot
- Glitch Bot

The characters use a shared articulated skeleton with named hips, spine, chest, neck, head, jaw, upper/lower arms, hands, upper/lower legs, feet, eyes and brow bones. The body and limb pieces are `SkinnedMesh` objects bound to a shared `Skeleton`; they are not flat SVG images or CSS-only rotations.

## 2. Facial rig
The head rig has separate eye, brow and jaw controls. Expressions such as happy, curious, thinking, confused, focused, surprised and excited drive the facial controls. The existing blink schedule also closes the 3D eyes.

## 3. Dialogue-synchronized mouth animation
`src/audio/extract_lipsync.py` reads the exact final mono `voice.wav` for each episode and extracts a smoothed amplitude envelope at 30 fps. The renderer passes this envelope to the browser; the jaw and mouth open/close against the recorded voice. This is amplitude-driven synchronization, not phoneme-level viseme alignment. The existing voice line schedule still controls when the character is speaking.

## 4. 3D acting and puzzle props
The Phase 5 acting cues now drive the 3D skeleton:
- enter, wave, think, glance-left/right, lean-in
- shrug, surprise, point, jump, cheer and laugh

Ten 3D prop families are generated for number, visual, pattern, grid, riddle, logic, letters, count, spatial and word puzzles. Props float and rotate; during the point gesture they move, pulse and brighten as the character directs attention toward them.

## 5. Rendering and offline dependency strategy
- Three.js and esbuild are npm dependencies.
- `src/render/build-3d.mjs` bundles the Three.js runtime into a local IIFE file before rendering.
- The HTML loads only local project scripts; it does not use a Three.js CDN.
- WebGL is enabled in the headless Chromium render configuration and SwiftShader is requested for software rendering.
- If WebGL initialization fails, the existing Phase 6/SVG character remains available as a browser fallback.
- Production rendering defaults to `REQUIRE_WEBGL_3D=true` and aborts rather than silently publishing an SVG fallback. Set it to `false` only for an intentional fallback test.

## 6. Preserved production requirements
- Four different puzzle videos per day
- 1080×1920 vertical output, 30 fps, 25 seconds
- English dialogue, full-duration background music, synchronized SFX
- Facebook Reels and YouTube Shorts publishing pipeline
- No correct answer or explanation in the video
- Existing puzzle banks, daily variety/reservation and publishing credentials remain unchanged

## 7. Build and test
```bash
npm install
npm run build:3d
npm run preview:3d
npm test
node --check src/render/character-3d.js
node --check src/render/render-day.mjs
python -m py_compile src/audio/extract_lipsync.py
```

Full render:
```bash
node src/puzzles/generate.mjs --out output/episodes.json
node src/render/render-day.mjs --input output/episodes.json --output output/videos
python src/validate/validate.py --directory output/videos
```

For a one-file visual preview, run `npm run preview:3d`; it creates `previews/Brain_Arena_Phase7_3D_Preview.html` with the Three.js runtime, CSS, scene engine and sample episode inlined. The preview is silent; the final MP4 renderer adds the actual music, voice and SFX.

For the first GitHub Actions run, use `workflow_dispatch` with `dry_run=true`; inspect all four MP4s before turning on automatic publishing.

## Technical boundary
This phase adds genuine 3D geometry, a Three.js skeleton, skinned meshes, bone-driven facial controls and amplitude-driven mouth movement. It does not yet use externally authored GLB character art, motion-capture data, or phoneme/viseme-level speech alignment.
