# Phase 5 — Intelligent Puzzle & Character Acting Engine

## Character Acting
The 25-second show now has a continuous acting choreography:
- 0.00–0.65: animated entrance
- 0.65–2.10: greeting wave
- 2.10–3.45: thinking pose
- 3.45–5.05: left/right eye glance
- 5.05–7.00: lean toward the puzzle
- 7.00–8.15: confused shrug
- 8.15–9.00: surprised reaction
- 9.00–14.00: point toward the challenge/countdown
- 14.00–15.00: jump
- 15.00–17.40: cheer
- 17.40–20.00: laugh
- 20.00–23.20: farewell wave
- 23.20–25.00: final jump

The timeline is data-driven and can be changed without rewriting the renderer.

## Puzzle variety
Ten puzzle families are now supported:
1. Number sequences
2. Odd-one-out visual IQ
3. Repeating patterns
4. Hidden-symbol grid
5. Tricky riddles
6. Logic and arithmetic reasoning
7. Alphabet sequences
8. Visual counting
9. Spatial rotation
10. Word analogies

The generator builds up to 160 deterministic candidate entries for a date, deduplicates by content fingerprint, and selects four different puzzle families for the daily set. When Cloudflare reservation credentials are configured, the larger candidate pool is sent to the reservation API to apply persistent no-repeat rules across days. The reservation key is versioned (`puzzle-kit-v02`), so upgrading the puzzle engine can refresh the current day's set without reusing an older same-day reservation.

## Audience engagement
- Every episode receives a short spoken challenge hook based on its puzzle family.
- The end card asks viewers to comment A, B, C or D.
- Title, description, tags and hashtags are selected to match the puzzle family.
- The correct answer and explanation remain private fields and are excluded from the browser-render payload.

## Voice text templating
The render pipeline substitutes `{{challengeHook}}` and `{{commentPrompt}}` in the per-episode timeline before voice synthesis. Each generated voice file is checked for overlap with the next line before rendering.

## QA
Run:
```bash
npm test
node --check src/render/game.js
node --check src/render/render-day.mjs
node src/puzzles/generate.mjs --out output/phase5-episodes.json
```
