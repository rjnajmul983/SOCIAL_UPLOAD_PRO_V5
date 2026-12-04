import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const timeline = JSON.parse(fs.readFileSync(path.join(root,"src/render/timeline.json"),"utf8"));

test("Phase 3 timeline is contiguous and exactly 25 seconds", () => {
  assert.equal(timeline.duration,25);
  assert.equal(timeline.phases[0].start,0);
  assert.equal(timeline.phases.at(-1).end,25);
  for(let i=0;i<timeline.phases.length;i++){
    const phase=timeline.phases[i];
    assert.ok(phase.end>phase.start);
    if(i>0) assert.equal(phase.start,timeline.phases[i-1].end);
  }
});

test("Phase 3 has synchronized audio cues in chronological order", () => {
  assert.ok(timeline.audioCues.length>=10);
  for(let i=0;i<timeline.audioCues.length;i++){
    const cue=timeline.audioCues[i];
    assert.ok(cue.time>=0 && cue.time<timeline.duration);
    if(i>0) assert.ok(cue.time>=timeline.audioCues[i-1].time);
  }
  for(const name of ["intro","puzzle_whoosh","thinking","countdown_tick","final_tick","cta_pop","outro","sparkle"]){
    assert.ok(timeline.audioCues.some(c=>c.type===name),`missing cue ${name}`);
  }
});

test("Phase 3 renderer contains theme, reaction, particle and burst systems", () => {
  const js=fs.readFileSync(path.join(root,"src/render/game.js"),"utf8");
  const css=fs.readFileSync(path.join(root,"src/render/style.css"),"utf8");
  const renderer=fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
  for(const token of ["THEME_META","REACTION_BY_KIND","buildParticles","triggerBurst","startEpisode"]){
    assert.ok(js.includes(token),`missing JS system ${token}`);
  }
  for(const token of ["data-theme","particle-drift","head-life","scene-burst"]){
    assert.ok(css.includes(token),`missing CSS system ${token}`);
  }
  assert.ok(renderer.includes("timelineConfig"));
  assert.ok(renderer.includes("--kind"));
});
