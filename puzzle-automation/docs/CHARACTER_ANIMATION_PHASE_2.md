
# Phase 2 — Character Design & Animation

## Visual direction
Four original, reusable vector characters are drawn as inline SVG. They are intentionally not based on existing cartoon franchises.

- **Professor Pixel:** puzzle host, glasses, white coat, bow tie, warm and encouraging.
- **Brainy:** pink/purple brain mascot, hoodie, antennae, energetic pattern expert.
- **Detective Dot:** trench coat, cap and magnifying glass; investigates visual clues.
- **Glitch Bot:** friendly blue robot with digital face, antenna and animated chest lights.

## Character animation system
- Idle breathing and gentle body bob
- Arm gestures: wave, think, point, shrug and cheer
- Expression states: excited, thinking, confused, surprised, happy and sad
- Blink cycle support
- Speech-bubble pop and talking animation
- Character-specific prop animation
- Countdown urgency pulse
- Correct-comment CTA pop

## 25-second show timeline
| Time | Scene | Character action |
|---|---|---|
| 0–2.1s | Intro | Wave + excited greeting |
| 2.1–7s | Think | Thinking pose; puzzle focus |
| 7–9s | Wonder | Confused expression + shrug |
| 9–15s | Countdown | Surprised face + point gesture |
| 15–20s | Comment CTA | Cheer + correct-comment CTA |
| 20–25s | Outro | Wave + invite viewers to challenge a friend |

## Technical
- Target canvas: 1080×1920
- Vector art: inline SVG
- Animation: CSS keyframes + JavaScript scene timeline
- No external image API or paid art dependency
- Compatible with the existing Playwright/FFmpeg rendering pipeline

## QA still required
The source has been updated, but the full Playwright 25-second capture must be run in GitHub Actions or a machine with Playwright Chromium installed. Check each of the four characters at every timeline phase, inspect text wrapping, and validate final MP4 output before enabling auto-publishing.
