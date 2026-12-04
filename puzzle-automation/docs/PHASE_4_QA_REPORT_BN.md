# Phase 4 QA Report

## Automated source checks
- No `reveal` phase remains in the published-video timeline.
- The video renderer creates a `publicEpisode` object that excludes `answer` and `explanation`.
- The browser game does not access `p.answer` or `p.explanation`.
- The 15–20 second section is a comment CTA only.
- Five countdown voice lines and five countdown tick cues are defined.
- Music, SFX and voice are mixed with sidechain ducking and a final limiter.

## Audio engine
- Continuous 25-second music track.
- Dense procedural SFX schedule (30+ cues).
- Voice line WAV generated per character.
- Piper neural TTS is optional; eSpeak NG fallback is installed by GitHub Actions.

## Remaining validation
A full 1080×1920 Playwright capture and review of the final MP4s still requires the cloud GitHub runner with Chromium. The source-level tests and local audio/mux tests must pass before any real auto-publishing is enabled.
