import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {spawnSync} from "node:child_process";

const root=process.cwd();
const engine=fs.readFileSync(path.join(root,"src/render/character-3d.js"),"utf8");
const renderer=fs.readFileSync(path.join(root,"src/render/render-day.mjs"),"utf8");
const preview=fs.readFileSync(path.join(root,"src/render/build-preview.mjs"),"utf8");
const capture=fs.readFileSync(path.join(root,"src/mocap/capture_mediapipe.py"),"utf8");
const retarget=fs.readFileSync(path.join(root,"src/mocap/retarget_mediapipe.py"),"utf8");

test("Phase 8 phoneme extractor produces frame-level visemes from actual voice timing",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"brain-arena-visemes-"));
  const wav=path.join(dir,"voice.wav");
  const timeline=path.join(dir,"timeline.json");
  const manifest=path.join(dir,"voice_manifest.json");
  const output=path.join(dir,"visemes.json");
  const createPy=[
    "import wave,math,struct,sys",
    "p=sys.argv[1]; rate=22050",
    "with wave.open(p,'wb') as w:",
    " w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)",
    " b=bytearray()",
    " for i in range(rate*2):",
    "  t=i/rate; a=0 if t<0.2 or t>1.7 else 0.23",
    "  b.extend(struct.pack('<h',int(a*math.sin(2*math.pi*210*t)*32767)))",
    " w.writeframes(b)"
  ].join("\n");
  const created=spawnSync("python",["-c",createPy,wav],{encoding:"utf8"});
  assert.equal(created.status,0,created.stderr);
  fs.writeFileSync(timeline,JSON.stringify({voiceLines:[{start:0.2,end:1.7,text:"Maybe five bright blue balloons!"}]}));
  fs.writeFileSync(manifest,JSON.stringify({lines:[{start:0.2,actual_duration:1.45,text:"Maybe five bright blue balloons!"}]}));
  const run=spawnSync("python",[
    "src/audio/extract_visemes.py","--input",wav,"--out",output,
    "--timeline",timeline,"--voice-manifest",manifest,"--fps","30"
  ],{cwd:root,encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const data=JSON.parse(fs.readFileSync(output,"utf8"));
  assert.equal(data.format,"brain-arena-visemes-v1");
  assert.equal(data.fps,30);
  assert.equal(data.frames.length,60);
  assert.ok(data.phonemeCount>8);
  assert.ok(data.events.some(e=>e.viseme==="MBP"));
  assert.ok(data.events.some(e=>e.viseme==="FV" || e.viseme==="SH"));
  assert.ok(data.frames.every(f=>["REST","MBP","FV","TH","AA","EE","IH","OH","OO","SH","KG","L"].includes(f.v)));
  assert.ok(data.frames.every(f=>f.open>=0 && f.open<=1));
  assert.ok(data.method.includes("approximate"));
  fs.rmSync(dir,{recursive:true,force:true});
});

test("Phase 8 Three.js face rig has lip, tongue, viseme blend shapes and automatic blink",()=>{
  for(const token of [
    "setVisemeTrack(data)","brain-arena-visemes-v1","currentViseme",
    "face.lips[0].scale","face.lips[1].scale","face.tongue.visible",
    'const blinkPhase = t % 4.25',"state.face.teeth.visible"
  ]) assert.ok(engine.includes(token),`missing facial feature ${token}`);
  for(const shape of ["MBP","FV","TH","AA","EE","IH","OH","OO","SH","KG","L","REST"]){
    assert.ok(engine.includes(shape),`missing viseme shape ${shape}`);
  }
});

test("Phase 8 renderer passes per-frame visemes and optional motion-capture track into WebGL",()=>{
  assert.ok(renderer.includes("src/audio/extract_visemes.py"));
  assert.ok(renderer.includes("setVisemeTrack(visemeTrackData)"));
  assert.ok(renderer.includes("setMotionCaptureTrack(motionTrackData)"));
  assert.ok(renderer.includes('get("--motion-track"'));
  assert.ok(renderer.includes("visemeFrames:characterRenderStatus.visemeFrames"));
  assert.ok(renderer.includes("motionCaptureFrames:characterRenderStatus.motionCaptureFrames"));
  assert.ok(renderer.includes("Phoneme-informed facial animation was not loaded"));
});

test("Phase 8 MediaPipe retargeter converts pose landmarks into named rig joints",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"brain-arena-mocap-"));
  const input=path.join(dir,"pose.json");
  const output=path.join(dir,"motion.json");
  const points=Array.from({length:33},()=>({x:0.5,y:0.5,z:0,visibility:0}));
  const set=(i,x,y)=>points[i]={x,y,z:0,visibility:1};
  set(0,0.5,0.15);
  set(11,0.38,0.3); set(12,0.62,0.3);
  set(13,0.25,0.45); set(14,0.82,0.22);
  set(15,0.22,0.58); set(16,0.91,0.16);
  set(23,0.43,0.58); set(24,0.57,0.58);
  set(25,0.42,0.78); set(26,0.59,0.78);
  set(27,0.41,0.95); set(28,0.60,0.95);
  fs.writeFileSync(input,JSON.stringify({format:"mediapipe-pose-33-v1",fps:30,frames:[
    {timestamp:0,landmarks:points},{timestamp:1/30,landmarks:points}
  ]}));
  const run=spawnSync("python",[
    "src/mocap/retarget_mediapipe.py","--input",input,"--out",output,"--fps","30"
  ],{cwd:root,encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const data=JSON.parse(fs.readFileSync(output,"utf8"));
  assert.equal(data.format,"brain-arena-motion-v1");
  assert.equal(data.source,"mediapipe-pose-33");
  assert.equal(data.frames.length,2);
  for(const name of ["upperArm.L","lowerArm.L","upperArm.R","lowerArm.R","upperLeg.L","lowerLeg.L","upperLeg.R","lowerLeg.R","spine","head"]){
    assert.ok(Array.isArray(data.frames[0].bones[name]),`missing ${name}`);
    assert.equal(data.frames[0].bones[name].length,3);
  }
  assert.ok(data.frames[0].confidence>0.5);
  fs.rmSync(dir,{recursive:true,force:true});
});

test("Phase 8 offers an optional local MediaPipe video-capture pipeline and standalone demo",()=>{
  assert.ok(capture.includes("mp.solutions.pose.Pose"));
  assert.ok(capture.includes("mediapipe-pose-33-v1"));
  assert.ok(retarget.includes("mediapipe-pose-33"));
  assert.ok(retarget.includes("brain-arena-motion-v1"));
  assert.ok(preview.includes("setVisemeTrack"));
  assert.ok(preview.includes("setMotionCaptureTrack"));
  assert.ok(preview.includes("Brain_Arena_Phase8_Advanced_Facial_Mocap_Preview.html"));
});
