# Phase 6 — Premium Cartoon Production Engine

## What changed
Phase 6 upgrades the existing offline SVG/CSS renderer into a more polished 2.5D cartoon production pipeline. It does not claim polygonal 3D or a real-time 3D model; it uses layered SVG artwork, perspective transforms, gradients, specular highlights, shadows and animated parallax.

### 1. Four layered environments
- Neon Lab: glass panels, luminous rings, floor perspective lines and floating geometric elements
- Space: ringed planets, nebulae, star points and a distant horizon
- Jungle: layered vines, oversized leaves, forest silhouettes and glowing spores
- Mystery: ancient arches, crystal forms, glyph rings and atmospheric depth

The environment is generated locally from inline SVG. No remote images, fonts or APIs are needed.

### 2. Character material pass
Every character receives an SVG specular highlight pass, soft face/body gloss, deeper contact shadows and enhanced eye/shoe/hand depth styling. Existing identity, costume and acting choreography are preserved.

### 3. Puzzle-specific hero props
Ten locally rendered prop illustrations:
- Number: dimensional cube
- Visual: magnifier
- Pattern: stacked geometric blocks
- Grid: symbol board
- Riddle: open question book
- Logic: gear
- Letters: letter forms
- Count: star token
- Spatial: compass
- Word: open book

### 4. Stage and lighting
A layered elliptical stage platform, rotating floor ring, environment-specific rim lighting, animated background layers, material reflections and dimensional option tiles have been added.

### 5. Existing pipeline preserved
- 1080×1920 vertical frame
- 25-second episode
- 30 FPS MP4 output
- Four episodes/day
- Original background music, character voice and synchronized SFX
- No answer or explanation is revealed
- Existing ten puzzle families and daily no-repeat reservation logic are unchanged

## Test
```bash
npm test
node --check src/render/scene-engine.js
node --check src/render/game.js
node --check src/render/render-day.mjs
```

For full video validation:
```bash
npm install
npx playwright install chromium
python -m pip install -r requirements.txt
node src/puzzles/generate.mjs --out output/episodes.json
node src/render/render-day.mjs --input output/episodes.json --output output/videos
python src/validate/validate.py --directory output/videos
```

## Visual scope
This phase is a procedural 2.5D SVG/CSS production upgrade, not a true 3D character rig. A true 3D rig would require authored 3D models, skeletons, skinning and a dedicated WebGL/Three.js pipeline.
