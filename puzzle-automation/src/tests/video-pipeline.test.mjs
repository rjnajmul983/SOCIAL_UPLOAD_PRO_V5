import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = file => fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
const timeline = JSON.parse(read("src/render/timeline.json"));
const renderer = read("src/render/render-day.mjs");
const template = read("src/render/template.html");
const player = read("src/render/quiz-player.js");
const audio = read("src/audio/generate_audio.py");
const workflow = read("../.github/workflows/daily-puzzle.yml");

test("Bangla IQ video uses one quiz, a 10-second countdown and answer reveal", () => {
  assert.equal(timeline.duration, 25);
  assert.equal(timeline.countdownSeconds, 10);
  assert.equal(timeline.countdownStart, 5);
  assert.equal(timeline.answerReveal, 15);
  assert.equal(timeline.outroStart, 22.5);
  assert.ok(template.includes("আপনার"));
  assert.ok(template.includes("পরীক্ষা করা হচ্ছে"));
  assert.ok(player.includes("episode.answer"));
  assert.ok(player.includes("episode.explanation"));
  assert.ok(player.includes("Math.ceil(ANSWER_AT - t)"));
});

test("active renderer contains no voice, TTS, lip-sync or 3D dependencies", () => {
  for (const forbidden of ["generate_voice.py", "extract_lipsync.py", "extract_visemes.py", "character-3d.js", "voice.wav", "viseme"]) {
    assert.ok(!renderer.includes(forbidden), `renderer should not use ${forbidden}`);
  }
  assert.ok(renderer.includes("window.renderAt"));
  assert.ok(renderer.includes("timedKeyframes"));
  assert.ok(renderer.includes('"concat"'));
  assert.ok(renderer.includes("music.wav"));
  assert.ok(renderer.includes("sfx.wav"));
  assert.ok(audio.includes("original emotional instrumental BGM"));
  assert.ok(audio.includes("no voice track"));
});

test("GitHub workflow installs Bengali fonts and respects manual dry-run", () => {
  assert.ok(workflow.includes("fonts-noto-core"));
  assert.ok(workflow.includes("fonts-noto-color-emoji"));
  assert.ok(workflow.includes("MANUAL_DRY_RUN"));
  assert.ok(workflow.includes("--dry-run"));
  assert.ok(!workflow.includes("espeak-ng"));
});
