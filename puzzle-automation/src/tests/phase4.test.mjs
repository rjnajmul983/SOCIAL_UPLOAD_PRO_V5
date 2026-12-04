import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const timeline=JSON.parse(fs.readFileSync(path.join(root,"src/render/timeline.json"),"utf8"));
const game=fs.readFileSync(path.join(root,"src/render/game.js"),"utf8");
const template=fs.readFileSync(path.join(root,"src/render/template.html"),"utf8");
const renderer=fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
const generator=fs.readFileSync(path.join(root,"src/puzzles/generate.mjs"),"utf8");

test("video timeline never contains an answer reveal phase",()=>{
  assert.equal(timeline.phases.some(p=>p.name==="reveal"),false);
  assert.ok(timeline.phases.some(p=>p.name==="cta" && p.start===15));
  assert.ok(template.includes("Choose A, B, C or D and comment below!"));
  assert.ok(!template.includes("THE CORRECT ANSWER IS"));
  assert.ok(!game.includes("p.answer"));
  assert.ok(!game.includes("p.explanation"));
});

test("answer key is not passed into browser renderer",()=>{
  assert.ok(renderer.includes("const publicEpisode ="));
  assert.ok(renderer.includes("choices:episode.choices"));
  assert.ok(!renderer.includes("answer:episode.answer"));
  assert.ok(!renderer.includes("explanation:episode.explanation"));
});

test("full-duration voice and countdown cue plan exists",()=>{
  assert.equal(timeline.duration,25);
  assert.ok(timeline.voiceLines.length>=9);
  assert.ok(timeline.voiceLines.every((line,i)=>line.end>line.start && (i===0 || line.start>=timeline.voiceLines[i-1].end)));
  assert.ok(timeline.voiceLines.some(line=>line.text.includes("{{commentPrompt}}")));
  assert.equal(timeline.voiceLines.filter(line=>/^(Five|Four|Three|Two|One)!$/.test(line.text)).length,5);
  assert.ok(timeline.audioCues.filter(c=>c.type==="countdown_tick").length===5);
  assert.ok(timeline.audioCues.length>=30);
});

test("generated descriptions do not promise a reveal or explanation",()=>{
  assert.ok(generator.includes("No spoilers"));
  assert.ok(!generator.includes("Watch the reveal and explanation"));
});

test("audio renderer mixes voice, ducked music and louder SFX",()=>{
  assert.ok(renderer.includes("sidechaincompress"));
  assert.ok(renderer.includes("volume=1.08[sfx]"));
  assert.ok(renderer.includes("generate_voice.py"));
});
