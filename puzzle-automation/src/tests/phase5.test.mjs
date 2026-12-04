import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import os from "node:os";

const root=process.cwd();
const timeline=JSON.parse(fs.readFileSync(path.join(root,"src/render/timeline.json"),"utf8"));
const game=fs.readFileSync(path.join(root,"src/render/game.js"),"utf8");
const css=fs.readFileSync(path.join(root,"src/render/style.css"),"utf8");
const template=fs.readFileSync(path.join(root,"src/render/template.html"),"utf8");

test("Phase 5 generator creates four different puzzle families",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"puzzle-v5-"));
  const out=path.join(dir,"episodes.json");
  const result=spawnSync("node",["src/puzzles/generate.mjs","--out",out],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const data=JSON.parse(fs.readFileSync(out,"utf8"));
  assert.equal(data.episodes.length,4);
  assert.equal(new Set(data.episodes.map(x=>x.kind)).size,4);
  assert.equal(new Set(data.episodes.map(x=>x.fingerprint)).size,4);
  for(const ep of data.episodes){
    assert.ok(ep.challengeHook);
    assert.ok(ep.commentPrompt);
    assert.ok(ep.characterArchetype);
    assert.equal(ep.choices.length,4);
    assert.ok(ep.answer && ep.explanation);
  }
  fs.rmSync(dir,{recursive:true,force:true});
});

test("Phase 5 supports ten puzzle types and expanded puzzle banks",()=>{
  const source=fs.readFileSync(path.join(root,"src/puzzles/generate.mjs"),"utf8");
  for(const kind of ["number","visual","pattern","grid","riddle","logic","letters","count","spatial","word"]){
    assert.ok(source.includes(`kind:"${kind}"`),`missing kind ${kind}`);
  }
  assert.ok(source.includes("for(let i=0;i<16;i++)"));
  assert.ok(source.includes("160-puzzle candidate pool"));
});

test("Character acting cues cover the complete 25-second show",()=>{
  assert.ok(timeline.actingCues.length>=12);
  assert.equal(timeline.actingCues[0].start,0);
  assert.equal(timeline.actingCues.at(-1).end,25);
  for(let i=0;i<timeline.actingCues.length;i++){
    const cue=timeline.actingCues[i];
    assert.ok(cue.end>cue.start);
    if(i>0) assert.equal(cue.start,timeline.actingCues[i-1].end);
  }
  for(const gesture of ["enter","wave","think","glance-left","glance-right","lean-in","shrug","surprise","point","jump","cheer","laugh"]){
    assert.ok(timeline.actingCues.some(c=>c.gesture===gesture),`missing gesture ${gesture}`);
  }
});

test("Game engine applies acting cues and dynamic comment CTA",()=>{
  assert.ok(game.includes("const actingCues = timeline.actingCues"));
  assert.ok(game.includes("activeActingIndex"));
  assert.ok(game.includes('$("cta-sub").textContent = p.commentPrompt'));
  assert.ok(template.includes('id="cta-sub"'));
  for(const token of ["character-enter","character-walk","character-jump","character-laugh","character-surprise"]){
    assert.ok(css.includes(token),`missing animation ${token}`);
  }
});

test("Puzzle answers remain private and are never shown in the video",()=>{
  assert.ok(!game.includes("p.answer"));
  assert.ok(!game.includes("p.explanation"));
  assert.ok(!template.includes("THE CORRECT ANSWER IS"));
  const renderer=fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
  assert.ok(renderer.includes("const publicEpisode ="));
  assert.ok(!renderer.includes("answer:episode.answer"));
});


test("Ten seeded days cover all ten puzzle families with four unique families per day",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"puzzle-v5-coverage-"));
  const kinds=new Set();
  for(let day=1;day<=10;day++){
    const out=path.join(dir,`day-${day}.json`);
    const env={...process.env,PUZZLE_DATE:`2026-12-${String(day).padStart(2,"0")}`,CF_API_BASE:"",CF_AUTOMATION_KEY:""};
    const result=spawnSync("node",["src/puzzles/generate.mjs","--out",out],{encoding:"utf8",env});
    assert.equal(result.status,0,result.stderr);
    const episodes=JSON.parse(fs.readFileSync(out,"utf8")).episodes;
    assert.equal(episodes.length,4);
    assert.equal(new Set(episodes.map(e=>e.kind)).size,4);
    assert.equal(new Set(episodes.map(e=>e.fingerprint)).size,4);
    for(const episode of episodes) kinds.add(episode.kind);
  }
  assert.equal(kinds.size,10);
  fs.rmSync(dir,{recursive:true,force:true});
});

test("Renderer substitutes episode-specific hook and comment prompt before voice synthesis",()=>{
  const renderer=fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
  assert.ok(renderer.includes('replaceAll("{{challengeHook}}"'));
  assert.ok(renderer.includes('replaceAll("{{commentPrompt}}"'));
  assert.ok(renderer.includes("episodeTimelinePath"));
  assert.ok(renderer.includes("challengeHook:episode.challengeHook"));
  assert.ok(renderer.includes("commentPrompt:episode.commentPrompt"));
});


test("Cloudflare reservation is versioned so a puzzle-kit upgrade can refresh today's set",()=>{
  const generator=fs.readFileSync(path.join(root,"src/puzzles/generate.mjs"),"utf8");
  const worker=fs.readFileSync(path.join(root,"cloudflare/src/index.ts"),"utf8");
  assert.ok(generator.includes('reservationVersion:"puzzle-kit-v02"'));
  assert.ok(worker.includes("const reservationKey = `${body.runDate}#${reservationVersion}`"));
  assert.ok(worker.includes(".bind(reservationKey).all()"));
  assert.ok(worker.includes("bind(reservationKey, nextSequence"));
});
