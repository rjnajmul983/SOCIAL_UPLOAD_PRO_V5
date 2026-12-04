# Phase 7 QA Report

## Implemented
- Three.js character runtime with four procedural 3D character styles
- Shared articulated `Skeleton` and bone-bound `SkinnedMesh` body/limb pieces
- Facial eye, brow and jaw controls
- 30fps voice-WAV amplitude extraction for dialogue-synchronized mouth animation
- Twelve acting cue mappings and ten 3D puzzle prop families
- Theme lighting and animated prop response
- Local esbuild bundle; no CDN dependency
- SVG fallback remains in the DOM if WebGL is unavailable; production defaults to fail-closed so a 2D fallback is not silently published

## Automated checks
- Node regression suite: 30/30 passed (Phase 1–7).
- JavaScript syntax checks passed for the Three.js engine, build script, renderer and game controller.
- Python syntax check passed for the lip-sync extractor.
- Synthetic PCM test passed: the extractor returns a 30fps envelope with silence and voiced segments in the expected places.
- Daily generator produced four episodes from four different puzzle families.
- Source-level tests verify the skeleton, skinned meshes, facial rig, ten 3D prop families, local bundling, renderer integration and SVG fallback.

## Build / visual verification limitation
The local environment could not complete npm dependency installation, so `npm run build:3d` did not run here and no Three.js bundle or Phase 7 MP4 preview is claimed as locally verified. The GitHub validation workflow now installs dependencies, runs `npm run build:3d`, creates the standalone preview with `npm run preview:3d`, and uploads it as the `brain-arena-phase7-3d-preview` artifact. The daily workflow builds the same bundle before rendering. The first GitHub `workflow_dispatch` run should use `dry_run=true` and must produce four MP4s with `characterRenderer: "three-webgl"` in `manifest.json` before automatic publishing is enabled.

## Full render verification
A successful source test does not prove the final WebGL output looks correct on every Chromium/GPU. Run the GitHub Actions `workflow_dispatch` with `dry_run=true`, download the four MP4s and inspect character framing, facial movement, lip sync, WebGL stability and audio synchronization before enabling public publishing. Production rendering defaults to `REQUIRE_WEBGL_3D=true`, so it aborts instead of silently publishing the SVG fallback.

## Known limits
- Lip movement follows a 30fps audio amplitude envelope. It is not yet phoneme/viseme-accurate.
- Characters are procedurally assembled from Three.js primitives, not imported production GLB assets.
- Motion is a hand-authored rig animation system, not motion capture.
