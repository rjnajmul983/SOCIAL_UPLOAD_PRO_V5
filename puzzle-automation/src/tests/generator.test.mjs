import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("daily generator creates four complete episodes", () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"puzzle-test-"));
  const out=path.join(dir,"episodes.json");
  const result=spawnSync("node",["src/puzzles/generate.mjs","--out",out],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const data=JSON.parse(fs.readFileSync(out,"utf8"));
  assert.equal(data.episodes.length,4);
  assert.equal(new Set(data.episodes.map(x=>x.id)).size,4);
  for(const p of data.episodes){
    assert.ok(p.prompt);
    assert.equal(p.choices.length,4);
    assert.ok(p.answer);
    assert.ok(p.explanation);
    assert.ok(p.title);
    assert.ok(p.description);
    assert.ok(["neon-lab","space","jungle","mystery"].includes(p.theme));
    assert.equal(p.showStyle,"cinematic-cartoon");
    assert.equal(p.camera,"locked-vertical");
  }
  fs.rmSync(dir,{recursive:true,force:true});
});
