# Architecture

```mermaid
flowchart TD
  A[GitHub Actions cron 18:30 UTC] --> B[Generate puzzle candidates]
  B --> C{Cloudflare D1 configured?}
  C -->|Yes| D[Reserve unused puzzle fingerprints]
  C -->|No| E[Local date-seeded selection]
  D --> F[HTML/CSS/JS scene]
  E --> F
  F --> G[Playwright capture]
  G --> H[FFmpeg + original music/SFX]
  H --> I[MP4 validation]
  I --> J[YouTube resumable upload]
  I --> K[Facebook Reels upload]
  J --> L[Scheduled/private publishAt]
  K --> M[Reels video_state SCHEDULED]
  L --> N[Cloudflare D1 status]
  M --> N
  N --> O[Android app dashboard integration later]
```

## Why this split?

- Cloudflare Worker handles small API/database requests only.
- Playwright and FFmpeg run in GitHub Actions, not Workers.
- D1 tracks puzzle fingerprints and publishing status.
- Video files are uploaded directly from the GitHub runner to YouTube and Meta; R2 is not required for the first version.
- The Android app will read status from the Worker API after its source code is supplied.

## Scheduling

- Daily build starts at 00:30 Bangladesh time (`18:30 UTC`).
- Four publication slots: 10:00, 13:00, 17:00, 21:00 Asia/Dhaka.
- YouTube: upload as private with `status.publishAt`.
- Facebook: Reels `upload_phase=finish`, `video_state=SCHEDULED`, `scheduled_publish_time`.
- Meta scheduled-Reel availability must be tested on the user's Page and current app permissions before enabling production.

## Idempotency

- Each episode ID is deterministic for the date and slot.
- Puzzle fingerprint is stored in D1 before rendering.
- Publishing status is stored separately per platform.
- A repeated workflow run must check the D1 episode record before uploading again. The initial starter uses an episode ID check and should be tested with a dry-run before production.


## Phase 7 3D render stage

- `src/render/build-3d.mjs` bundles the local `three` npm dependency with esbuild; no CDN is used.
- `src/render/character-3d.js` creates the articulated character skeleton, skinned meshes, face controls and puzzle props.
- `src/audio/extract_lipsync.py` extracts the voice WAV amplitude envelope at 30fps and the renderer sends it to the jaw controller.
- `src/render/render-day.mjs` reports whether each episode used `three-webgl` or the SVG fallback in `manifest.json`.
