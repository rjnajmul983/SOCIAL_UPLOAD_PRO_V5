import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const engine = fs.readFileSync(path.join(root,"src/render/character-3d.js"),"utf8");
const template = fs.readFileSync(path.join(root,"src/render/template.html"),"utf8");
const game = fs.readFileSync(path.join(root,"src/render/game.js"),"utf8");
const render = fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
const build = fs.readFileSync(path.join(root,"src/render/build-3d.mjs"),"utf8");
const previewBuild = fs.readFileSync(path.join(root,"src/render/build-preview.mjs"),"utf8");
const css = fs.readFileSync(path.join(root,"src/render/style.css"),"utf8");
const pkg = JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));

test("Phase 7 uses genuine Three.js geometry, skeletons and skinned meshes",()=>{
  assert.ok(engine.includes('import * as THREE from "three"'));
  assert.ok(engine.includes("new THREE.Bone()"));
  assert.ok(engine.includes("new THREE.Skeleton(bones)"));
  assert.ok(engine.includes("new THREE.SkinnedMesh"));
  assert.ok(engine.includes("mesh.bind(skeleton)"));
  assert.ok(engine.includes("new THREE.WebGLRenderer"));
  for(const name of ["professor","brainy","detective","glitch"]){
    assert.ok(engine.includes(`${name}:`),`missing 3D character ${name}`);
  }
});

test("Phase 7 has bone-driven eye, brow and jaw facial controls",()=>{
  for(const bone of ['"jaw"','"eye.L"','"eye.R"','"brow.L"','"brow.R"']){
    assert.ok(engine.includes(bone),`missing facial rig control ${bone}`);
  }
  assert.ok(engine.includes("function setExpression"));
  assert.ok(engine.includes("function setTalking"));
  assert.ok(engine.includes("state.face.jaw.rotation.x"));
});

test("Phase 7 has ten real 3D puzzle prop branches and gesture interaction",()=>{
  for(const kind of ["number","visual","pattern","letters","grid","riddle","word","logic","count","spatial"]){
    assert.ok(engine.includes(`kind === "${kind}"`) || engine.includes(`kind === "${kind}" ||`),`missing prop ${kind}`);
  }
  assert.ok(engine.includes("new THREE.ExtrudeGeometry"));
  assert.ok(engine.includes('state.gesture === "point"'));
  assert.ok(engine.includes("state.prop.rotation.y"));
});

test("Phase 7 is bundled locally before the HTML renderer starts",()=>{
  assert.ok(pkg.dependencies.three);
  assert.ok(pkg.dependencies.esbuild);
  assert.ok(pkg.scripts["preview:3d"]);
  assert.ok(build.includes("bundle: true"));
  assert.ok(previewBuild.includes("Brain_Arena_Phase8_Advanced_Facial_Mocap_Preview.html"));
  assert.ok(previewBuild.includes("const three = read(path.join(here,\"character-3d.bundle.js\"))"));
  assert.ok(previewBuild.includes("const bootScript"));
  assert.ok(render.includes('import { build } from "esbuild"'));
  assert.ok(render.includes('outfile:path.join(here,"character-3d.bundle.js")'));
  assert.ok(template.indexOf('src="./character-3d.bundle.js"') > template.indexOf('src="./scene-engine.js"'));
  assert.ok(template.indexOf('src="./character-3d.bundle.js"') < template.indexOf('src="./game.js"'));
  assert.ok(!engine.includes("https://"));
});

test("Phase 7 game timeline drives 3D acting, expression and talking controls",()=>{
  assert.ok(game.includes("window.BRAIN_ARENA_3D_ENGINE?.setExpression(value)"));
  assert.ok(game.includes("window.BRAIN_ARENA_3D_ENGINE?.setGesture(value)"));
  assert.ok(game.includes("window.BRAIN_ARENA_3D_ENGINE?.setTalking(value)"));
  assert.ok(game.includes('character3D.mount(character, type, theme, p.kind || "logic")'));
  assert.ok(game.includes("character3D?.startAt(start)"));
  assert.ok(css.includes("#character.webgl-ready>svg"));
  assert.ok(css.includes(".brain-arena-3d-canvas"));
});

test("Phase 7 extracts the final voice WAV into a usable 30fps mouth envelope",()=>{
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"brain-arena-lipsync-test-"));
  const wav = path.join(temp,"voice.wav");
  const json = path.join(temp,"lipsync.json");
  const py = [
    "import wave,math,struct,sys",
    "p=sys.argv[1]; rate=22050; duration=1.0",
    "with wave.open(p,'wb') as w:",
    " w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)",
    " frames=[]",
    " for i in range(rate):",
    "  t=i/rate; amp=0 if t<0.2 or 0.55<=t<0.75 else 0.65",
    "  v=int(amp*math.sin(2*math.pi*220*t)*32767)",
    "  frames.append(struct.pack('<h',v))",
    " w.writeframes(b''.join(frames))"
  ].join("\n");
  const create = spawnSync("python",["-c",py,wav],{encoding:"utf8"});
  assert.equal(create.status,0,create.stderr);
  const run = spawnSync("python",[
    "src/audio/extract_lipsync.py","--input",wav,"--out",json,"--fps","30"
  ],{cwd:root,encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const data = JSON.parse(fs.readFileSync(json,"utf8"));
  assert.equal(data.fps,30);
  assert.equal(data.frames.length,30);
  assert.ok(data.frames.slice(0,4).every(v=>v<0.1));
  assert.ok(Math.max(...data.frames.slice(7,15))>0.7);
  assert.ok(data.frames.slice(18,21).every(v=>v<0.1));
  fs.rmSync(temp,{recursive:true,force:true});
});

test("Phase 7 passes the exact generated voice envelope to the WebGL jaw controller",()=>{
  assert.ok(render.includes("src/audio/extract_lipsync.py"));
  assert.ok(render.includes('path.join(audioDir,"voice.wav")'));
  assert.ok(render.includes("window.BRAIN_ARENA_3D_ENGINE?.setLipSync(lipSyncData)"));
  assert.ok(render.includes('REQUIRE_WEBGL_3D !== "false"'));
  assert.ok(render.includes("refusing to render/publish a 2D fallback"));
  assert.ok(render.includes('characterRenderer:characterRenderStatus.mounted ? "three-webgl" : "svg-fallback"'));
  assert.ok(render.includes("skeletonBones:characterRenderStatus.bones || 0"));
  assert.ok(engine.includes("function setLipSync(data)"));
  assert.ok(engine.includes("Math.floor(elapsed * (state.lipSync.fps || 30))"));
});
