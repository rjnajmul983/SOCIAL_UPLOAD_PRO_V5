import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const bengaliPattern = /[\u0980-\u09FF]/;

test("daily generator creates four distinct Bengali IQ quiz episodes", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bangla-iq-test-"));
  try {
    const out = path.join(dir, "episodes.json");
    const result = spawnSync("node", ["src/puzzles/generate.mjs", "--out", out], {
      encoding: "utf8",
      env: { ...process.env, CF_API_BASE: "", CF_AUTOMATION_KEY: "" }
    });
    assert.equal(result.status, 0, result.stderr);
    const data = JSON.parse(fs.readFileSync(out, "utf8"));
    assert.equal(data.episodes.length, 4);
    assert.equal(new Set(data.episodes.map(item => item.id)).size, 4);
    assert.equal(new Set(data.episodes.map(item => item.fingerprint)).size, 4);
    assert.equal(new Set(data.episodes.map(item => item.category)).size, 4);
    for (const episode of data.episodes) {
      assert.ok(bengaliPattern.test(episode.prompt), `prompt is not Bengali: ${episode.prompt}`);
      assert.equal(episode.choices.length, 4);
      assert.ok(episode.choices.includes(episode.answer));
      assert.ok(bengaliPattern.test(episode.explanation));
      assert.ok(episode.title.includes("আপনার IQ পরীক্ষা করা হচ্ছে"));
      assert.ok(episode.description.includes("১০ সেকেন্ড"));
      assert.equal(episode.showStyle, "premium-bangla-quiz");
      assert.equal(episode.camera, "locked-vertical");
      assert.ok(!("character" in episode));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("seeded daily generation is reproducible and cross-day candidates vary", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bangla-iq-seed-"));
  try {
    const outputs = [];
    for (const date of ["2026-12-05", "2026-12-06"]) {
      const out = path.join(dir, `${date}.json`);
      const env = { ...process.env, PUZZLE_DATE: date, CF_API_BASE: "", CF_AUTOMATION_KEY: "" };
      const result = spawnSync("node", ["src/puzzles/generate.mjs", "--out", out], { encoding: "utf8", env });
      assert.equal(result.status, 0, result.stderr);
      outputs.push(JSON.parse(fs.readFileSync(out, "utf8")));
    }
    assert.notDeepEqual(outputs[0].episodes.map(item => item.fingerprint), outputs[1].episodes.map(item => item.fingerprint));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});


test("ten puzzle families appear across a ten-day generation sample", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bangla-iq-coverage-"));
  try {
    const kinds = new Set();
    for (let day = 1; day <= 10; day++) {
      const date = `2026-12-${String(day).padStart(2, "0")}`;
      const out = path.join(dir, `${date}.json`);
      const env = { ...process.env, PUZZLE_DATE: date, CF_API_BASE: "", CF_AUTOMATION_KEY: "" };
      const result = spawnSync("node", ["src/puzzles/generate.mjs", "--out", out], { encoding: "utf8", env });
      assert.equal(result.status, 0, result.stderr);
      const episodes = JSON.parse(fs.readFileSync(out, "utf8")).episodes;
      assert.equal(episodes.length, 4);
      for (const episode of episodes) kinds.add(episode.kind);
    }
    assert.equal(kinds.size, 10);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
