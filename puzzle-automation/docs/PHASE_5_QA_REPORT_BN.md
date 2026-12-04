# Phase 5 QA Report

## Automated checks
- Node test suite: 17/17 passed.
- Puzzle generator, game engine and render pipeline JavaScript syntax checks passed.
- Four daily episodes generated with four distinct puzzle families.
- Ten seeded days covered all ten puzzle families, with four distinct puzzle families per day.
- Acting timeline contains 14 contiguous cues covering 0–25 seconds.
- Four dynamic character voice tracks generated successfully using the free eSpeak NG fallback; no line overlaps were found.
- Per-episode challenge hook and comment prompt are substituted before voice synthesis.
- Answer and explanation remain absent from the browser allow-list.
- Daily Cloudflare reservation continues to check `used_puzzles` fingerprints for cross-day duplicate prevention; same-day reservation keys are versioned to allow puzzle-kit upgrades.

## Ten puzzle families
Number sequences, visual odd-one-out, repeating patterns, hidden-symbol grids, riddles, logic arithmetic, alphabet sequences, visual counting, spatial rotations and word analogies.

## Local render limitation
The project source includes Playwright and the GitHub Actions workflow installs Chromium. This working environment does not have the Playwright npm package; the system Chromium screenshot attempt also failed during GPU startup. Therefore a full 1080×1920 MP4 visual capture was not claimed as passed. The next production check is GitHub Actions `workflow_dispatch` with `dry_run=true`, followed by manual inspection of all four MP4s.

## Cross-day no-repeat note
Persistent cross-day uniqueness is enforced only when `CF_API_BASE` and `CF_AUTOMATION_KEY` point to the Cloudflare D1 reservation worker. Local fallback mode guarantees four different puzzle families and no duplicate fingerprints within the same day, but does not persist history between runs.
