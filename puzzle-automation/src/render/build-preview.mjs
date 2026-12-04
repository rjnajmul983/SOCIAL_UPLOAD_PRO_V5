import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, "../..");
const read = file => fs.readFileSync(file, "utf8");

await build({
  entryPoints:[path.join(here,"character-3d.js")],
  bundle:true, platform:"browser", format:"iife", target:["chrome120"],
  outfile:path.join(here,"character-3d.bundle.js"),
  minify:true, legalComments:"none", sourcemap:false, treeShaking:true
});

const template = read(path.join(here,"template.html"));
const css = read(path.join(here,"style.css"));
const scene = read(path.join(here,"scene-engine.js"));
const three = read(path.join(here,"character-3d.bundle.js"));
const game = read(path.join(here,"game.js"));
const timeline = JSON.parse(read(path.join(here,"timeline.json")));

const sample = {
  id:"phase8-preview", sequence:1, category:"Spatial Reasoning", kind:"spatial",
  character:"professor", theme:"space",
  prompt:"Follow the rotation. Which arrow comes next?",
  visual:"→     ↙     ↑     ↘     ←     ?",
  visualGrid:null, choices:["↖","←","↗","↙"],
  fingerprint:"phase8-preview-3d", difficulty:"Medium",
  characterArchetype:"THE PUZZLE MASTER",
  challengeHook:"follow the rotating arrows!",
  commentPrompt:"Choose A, B, C or D and comment below!"
};

const publicEpisode = Object.fromEntries([
  "id","sequence","category","kind","character","theme","prompt","visual",
  "visualGrid","choices","fingerprint","difficulty","characterArchetype",
  "challengeHook","commentPrompt"
].map(key => [key, sample[key]]));

const script = source => `<script>\n${source}\n</script>`;
const timelineScript = `<script>window.BRAIN_ARENA_TIMELINE=${JSON.stringify(timeline)};</script>`;
const demoShapes = {
  REST:{open:0.035,wide:0.32,round:0.04,press:0,lower:0,tongue:0},
  MBP:{open:0.008,wide:0.55,round:0,press:1,lower:0,tongue:0},
  FV:{open:0.16,wide:0.28,round:0,press:0,lower:0.82,tongue:0},
  AA:{open:0.82,wide:0.18,round:0,press:0,lower:0,tongue:0.05},
  EE:{open:0.25,wide:0.92,round:0,press:0,lower:0,tongue:0},
  OH:{open:0.43,wide:0.12,round:0.78,press:0,lower:0,tongue:0},
  OO:{open:0.15,wide:0.035,round:1,press:0,lower:0,tongue:0},
  SH:{open:0.13,wide:0.12,round:0.82,press:0,lower:0,tongue:0},
  L:{open:0.23,wide:0.48,round:0,press:0,lower:0,tongue:0.58}
};
const demoSequence = ["MBP","EE","AA","L","FV","OH","OO","SH","EE","AA"];
const demoVisemeTrack = {
  format:"brain-arena-visemes-v1",fps:30,duration:25,
  method:"preview-only synthetic viseme timing",
  events:[],
  frames:Array.from({length:750},(_,i)=>{
    const t=i/30;
    const line=(timeline.voiceLines||[]).find(v=>t>=v.start&&t<v.end);
    const viseme=line?demoSequence[Math.floor(((t-line.start)/Math.max(.1,line.end-line.start))*demoSequence.length)%demoSequence.length]:"REST";
    return {v:viseme,...demoShapes[viseme],energy:line?0.8:0,active:Boolean(line)};
  })
};
const demoMotionTrack = {
  format:"brain-arena-motion-v1",source:"preview-synthetic-demo",
  fps:30,duration:25,
  frames:Array.from({length:750},(_,i)=>{
    const t=i/30;
    const wave=t<2.2?1.0:0;
    const point=t>=9&&t<15?1.0:0;
    const cheer=t>=15&&t<20?1.0:0;
    const rightArm=wave?(1.0+Math.sin(t*8)*0.28):(point?0.95:(cheer?1.7:0.05));
    const leftArm=cheer?-1.55:(wave?0.15:0.02);
    const rightFore=wave?Math.sin(t*9)*0.5:(point?-0.18:0.05);
    const leftFore=cheer?-0.2:0;
    const bones={
      "upperArm.L":[0,0,leftArm],
      "lowerArm.L":[0,0,leftFore],
      "upperArm.R":[0,0,rightArm],
      "lowerArm.R":[0,0,rightFore],
      "upperLeg.L":[0,0,Math.sin(t*2)*0.04],
      "lowerLeg.L":[0,0,0],
      "upperLeg.R":[0,0,-Math.sin(t*2)*0.04],
      "lowerLeg.R":[0,0,0],
      spine:[0,0,Math.sin(t*1.8)*0.035],
      head:[0,Math.sin(t*0.9)*0.08,Math.sin(t*1.4)*0.025]
    };
    return {t,bones,confidence:1};
  })
};
const trackScript = `<script>
window.BRAIN_ARENA_3D_ENGINE?.setVisemeTrack(${JSON.stringify(demoVisemeTrack)});
window.BRAIN_ARENA_3D_ENGINE?.setMotionCaptureTrack(${JSON.stringify(demoMotionTrack)});
</script>`;
const bootScript = `<script>window.startEpisode(${JSON.stringify(publicEpisode)},window.BRAIN_ARENA_TIMELINE);</script>`;
const replacement = [
  timelineScript,
  script(scene),
  script(three),
  trackScript,
  script(game),
  bootScript
].join("\n");

let html = template.replace(
  '<link rel="stylesheet" href="./style.css">',
  `<style>\n${css}\n</style>`
);
html = html.replace(
  '<script src="./scene-engine.js"></script>\n  <script src="./character-3d.bundle.js"></script>\n  <script src="./game.js"></script>',
  replacement
);

const output = path.join(project,"previews","Brain_Arena_Phase8_Advanced_Facial_Mocap_Preview.html");
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html,"utf8");
console.log(`Created standalone Phase 8 preview: ${output} (${Buffer.byteLength(html)} bytes)`);
