import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root=process.cwd();
const template=fs.readFileSync(path.join(root,"src/render/template.html"),"utf8");
const scene=fs.readFileSync(path.join(root,"src/render/scene-engine.js"),"utf8");
const game=fs.readFileSync(path.join(root,"src/render/game.js"),"utf8");
const css=fs.readFileSync(path.join(root,"src/render/style.css"),"utf8");

test("Phase 6 template loads offline scene engine before the episode renderer",()=>{
  assert.ok(template.includes('id="environment-layer"'));
  assert.ok(template.includes('id="stage-platform"'));
  assert.ok(template.includes('id="puzzle-prop"'));
  assert.ok(template.indexOf('src="./scene-engine.js"') < template.indexOf('src="./game.js"'));
});

test("Phase 6 contains four original offline environment scenes",()=>{
  for(const theme of ["neon-lab","space","jungle","mystery"]){
    assert.ok(scene.includes(`"${theme}"`),`missing ${theme} environment`);
  }
  assert.ok(scene.includes("world-far"));
  assert.ok(scene.includes("world-mid"));
  assert.ok(scene.includes("world-near"));
  assert.ok(scene.includes('viewBox="0 0 1080 1920"'));
  assert.ok(!scene.includes("http://") && !scene.includes("https://"));
});

test("Phase 6 supplies puzzle-specific 3D-style prop artwork for all ten families",()=>{
  for(const kind of ["number","visual","pattern","grid","riddle","logic","letters","count","spatial","word"]){
    assert.ok(scene.includes(`${kind}:`),`missing prop ${kind}`);
  }
  assert.ok(scene.includes("function renderPuzzleProp"));
  assert.ok(game.includes('sceneEngine.renderPuzzleProp(p.kind || "logic")'));
});

test("Phase 6 applies character specular material pass and scene rendering",()=>{
  assert.ok(scene.includes("function enhanceCharacter"));
  assert.ok(scene.includes("phase6-material-pass"));
  assert.ok(scene.includes("phase6-specular"));
  assert.ok(game.includes("sceneEngine.enhanceCharacter(character)"));
  assert.ok(game.includes("sceneEngine.renderScene(theme"));
});

test("Phase 6 CSS includes layered depth, stage lighting and premium material effects",()=>{
  for(const token of ["stage-platform","world-far-drift","world-object-float","material-gloss","puzzle-prop-hover","perspective:","inset 0 2px 0"]){
    assert.ok(css.includes(token),`missing visual effect ${token}`);
  }
  assert.ok(css.includes('#frame[data-theme="space"] .stage-platform'));
  assert.ok(css.includes('#frame[data-theme="jungle"] .stage-platform'));
});


test("Phase 6 scene engine renders themed SVG and props in a DOM harness",()=>{
  const elements={
    "environment-layer":{dataset:{},innerHTML:""},
    "frame":{dataset:{}},
    "puzzle-prop":{dataset:{},innerHTML:""}
  };
  const document={getElementById:id=>elements[id]||null};
  const window={};
  const source=fs.readFileSync(path.join(root,"src/render/scene-engine.js"),"utf8");
  vm.runInNewContext(source,{window,document});
  const engine=window.BRAIN_ARENA_SCENE_ENGINE;
  assert.deepEqual(Array.from(engine.sceneKeys).sort(),["jungle","mystery","neon-lab","space"].sort());
  assert.equal(engine.propKeys.length,10);
  engine.renderScene("jungle","test-seed");
  assert.equal(elements["environment-layer"].dataset.world,"jungle");
  assert.equal(elements.frame.dataset.production,"phase6");
  assert.ok(elements["environment-layer"].innerHTML.includes("world-jungle"));
  engine.renderPuzzleProp("riddle");
  assert.equal(elements["puzzle-prop"].dataset.kind,"riddle");
  assert.ok(elements["puzzle-prop"].innerHTML.includes("?"));
  let materialMarkup="";
  const svg={querySelector:()=>null,insertAdjacentHTML:(where,markup)=>{materialMarkup=markup;}};
  const character={dataset:{},querySelector:()=>svg};
  engine.enhanceCharacter(character);
  assert.equal(character.dataset.material,"premium-2.5d");
  assert.ok(materialMarkup.includes("phase6-material-pass"));
});
