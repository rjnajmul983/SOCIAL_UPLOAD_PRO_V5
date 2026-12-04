# Phase 4 — Voice, Audio Direction & No-Spoiler Video

## User's non-negotiable creative rules
1. Never show the correct answer or explanation in the published video.
2. Keep the answer key only in the private episode JSON/backend; it is removed from the browser payload before rendering.
3. Every video has continuous original background music for the full 25 seconds.
4. Use many clearly audible, punchy original sound effects for popups, transitions, option entrances, countdown, CTA and outro.
5. If a countdown is present, every number gets a matching tick/beep; the final tick is stronger.
6. Dialogue is synchronized with the character mouth/talking state.
7. Music automatically ducks under voice; SFX remain strong and are only lightly ducked under speech to preserve intelligibility.
8. No camera cuts; retain the locked vertical composition.

## Video sequence
| Time | On-screen content | Dialogue/audio |
|---|---|---|
| 0–2.1s | Character greeting | Intro whoosh, chime, popup; greeting voice |
| 2.1–7s | Puzzle and four choices | Puzzle swoosh, four option pops, thinking sparkle; clue voice |
| 7–9s | Character asks viewer | Popup and sparkle; “What's your answer?” |
| 9–15s | Five-second countdown | Five spoken numbers and five synchronized countdown ticks; stronger final tick |
| 15–20s | No-spoiler CTA card | “Time's up! Comment your answer below!”; CTA whoosh/pop |
| 20–25s | Character outro | Outro whoosh, chime, popup and sparkle |

## Voice engine
- Preferred: Piper neural TTS if `piper` and a compatible voice model are configured.
- Free fallback: local eSpeak NG/eSpeak. This fallback is more synthetic/robotic than neural TTS.
- Per-character Piper model environment variables:
  - `PIPER_MODEL_PROFESSOR`
  - `PIPER_MODEL_BRAINY`
  - `PIPER_MODEL_DETECTIVE`
  - `PIPER_MODEL_GLITCH`
- Optional `PIPER_BIN` points to the Piper executable.
- If no Piper model is supplied, the pipeline automatically uses eSpeak NG.

## Audio mix
- Continuous 25-second music bed; short anti-click fade only at the end.
- SFX gain target: 1.08 before final limiter.
- Music gain target: 0.36; sidechain ducking under voice.
- Voice gain target: 1.05.
- Final FFmpeg limiter protects against clipping.

## Important note
The current cloud workflow installs eSpeak NG automatically, so voice generation has no paid API dependency. Piper can improve voice naturalness, but a suitable model must be separately obtained and configured; the project does not download a model automatically.
