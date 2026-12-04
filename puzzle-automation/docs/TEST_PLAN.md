# Test Plan

## Local/CI tests

- Puzzle generator returns exactly four episodes.
- Each episode has a non-empty prompt, four options, answer and explanation.
- Episode IDs are unique for the date.
- Render output is 1080×1920, H.264 MP4, AAC audio, 30 FPS target.
- Duration is 20–25 seconds.
- Audio track exists.
- No publishing occurs in dry-run mode.

## Platform tests

1. YouTube private test upload.
2. Confirm title, description and tags.
3. Confirm `publishAt` is accepted and scheduled.
4. Facebook test Page Reels upload.
5. Confirm processing and scheduled state.
6. Test token expiry and retry.
7. Test repeated workflow run; it must not upload duplicate episode IDs.

## Production gate

Do not set `ENABLE_AUTO_PUBLISH=true` until all checks pass.
