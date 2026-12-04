import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { build } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, "../..");
const args = process.argv.slice(2);
const get = (n, d) => { const i=args.indexOf(n); return i>=0 ? args[i+1] : d; };
const input = get("--input", path.join(project,"output/episodes.json"));
const outDir = get("--output", path.join(project,"output/videos"));
const motionTrackArg = get("--motion-track", process.env.MOCAP_TRACK || "");
const motionTrackPath = motionTrackArg ? path.resolve(project, motionTrackArg) : "";
const motionCaptureData = motionTrackPath
  ? JSON.parse(fs.readFileSync(motionTrackPath,"utf8"))
  : null;
const payload = JSON.parse(fs.readFileSync(input,"utf8"));
const timeline = JSON.parse(fs.readFileSync(path.join(here,"timeline.json"),"utf8"));
fs.mkdirSync(outDir,{recursive:true});
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(),"brain-arena-"));
const template = pathToFileURL(path.join(here,"template.html")).href;
await build({
  entryPoints:[path.join(here,"character-3d.js")],
  bundle:true, platform:"browser", format:"iife", target:["chrome120"],
  outfile:path.join(here,"character-3d.bundle.js"),
  minify:true, legalComments:"none", sourcemap:false, treeShaking:true
});
const browser = await chromium.launch({
  headless:true,
  args:["--no-sandbox","--disable-dev-shm-usage","--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
});
const manifest = [];

function run(command, argv) {
  return new Promise((resolve,reject)=>{
    const child=spawn(command,argv,{stdio:"inherit"});
    child.on("error",reject);
    child.on("exit",code=>code===0?resolve():reject(new Error(`${command} exited ${code}`)));
  });
}

try {
  for (const episode of payload.episodes) {
    console.log(`Rendering ${episode.id} — ${episode.category}`);
    const audioDir = path.join(tempDir,`${episode.id}-audio`);
    const episodeTimeline = JSON.parse(JSON.stringify(timeline));
    episodeTimeline.voiceLines = (episodeTimeline.voiceLines || []).map(line => ({
      ...line,
      text: String(line.text || "")
        .replaceAll("{{challengeHook}}", episode.challengeHook || "solve the challenge!")
        .replaceAll("{{commentPrompt}}", episode.commentPrompt || "comment your choice below!")
    }));
    const episodeTimelinePath = path.join(audioDir,"timeline.json");
    fs.mkdirSync(audioDir,{recursive:true});
    fs.writeFileSync(episodeTimelinePath,JSON.stringify(episodeTimeline,null,2));
    await run("python",[
      path.join(project,"src/audio/generate_audio.py"),
      "--theme",String(episode.sequence),
      "--kind",String(episode.kind || "logic"),
      "--character",String(episode.character || "professor"),
      "--timeline",episodeTimelinePath,
      "--out",audioDir
    ]);
    await run("python",[
      path.join(project,"src/audio/generate_voice.py"),
      "--character",String(episode.character || "professor"),
      "--timeline",episodeTimelinePath,
      "--out",audioDir
    ]);
    const voiceManifest = JSON.parse(fs.readFileSync(path.join(audioDir,"voice_manifest.json"),"utf8"));
    const lipSyncPath = path.join(audioDir,"lipsync.json");
    await run("python",[
      path.join(project,"src/audio/extract_lipsync.py"),
      "--input",path.join(audioDir,"voice.wav"),
      "--out",lipSyncPath,
      "--fps","30"
    ]);
    const lipSync = JSON.parse(fs.readFileSync(lipSyncPath,"utf8"));
    const visemePath = path.join(audioDir,"visemes.json");
    await run("python",[
      path.join(project,"src/audio/extract_visemes.py"),
      "--input",path.join(audioDir,"voice.wav"),
      "--out",visemePath,
      "--timeline",episodeTimelinePath,
      "--voice-manifest",path.join(audioDir,"voice_manifest.json"),
      "--fps","30"
    ]);
    const visemeData = JSON.parse(fs.readFileSync(visemePath,"utf8"));
    if (!Array.isArray(visemeData.frames) || visemeData.frames.length < 1) {
      throw new Error(`No phoneme-informed viseme frames were produced for ${episode.id}.`);
    }
    const voiceLines = (episodeTimeline.voiceLines || []).map((line,index) => {
      const actual = voiceManifest.lines[index]?.actual_duration || (line.end-line.start);
      const nextStart = episodeTimeline.voiceLines[index+1]?.start ?? episodeTimeline.duration;
      const end = line.start + actual;
      if (end > nextStart - 0.025) {
        throw new Error(`Voice line ${index+1} overlaps the next line for ${episode.id}; shorten dialogue or increase TTS speed.`);
      }
      return {...line,end};
    });
    const renderTimeline = {...episodeTimeline,voiceLines};

    const context = await browser.newContext({
      viewport:{width:1080,height:1920},
      deviceScaleFactor:1,
      recordVideo:{dir:tempDir,size:{width:1080,height:1920}}
    });
    const page = await context.newPage();
    await page.goto(template);
    // Keep the answer key and explanation server-side only. They are never sent to the browser/video.
    const publicEpisode = {
      id:episode.id, sequence:episode.sequence, category:episode.category,
      kind:episode.kind, character:episode.character, theme:episode.theme,
      prompt:episode.prompt, visual:episode.visual, visualGrid:episode.visualGrid,
      choices:episode.choices, fingerprint:episode.fingerprint,
      difficulty:episode.difficulty, characterArchetype:episode.characterArchetype,
      challengeHook:episode.challengeHook, commentPrompt:episode.commentPrompt
    };
    await page.evaluate(({episode, timelineConfig, lipSyncData, visemeTrackData, motionTrackData}) => {
      window.BRAIN_ARENA_3D_ENGINE?.setLipSync(lipSyncData);
      window.BRAIN_ARENA_3D_ENGINE?.setVisemeTrack(visemeTrackData);
      window.BRAIN_ARENA_3D_ENGINE?.setMotionCaptureTrack(motionTrackData);
      window.startEpisode(episode, timelineConfig);
    }, {
      episode:publicEpisode, timelineConfig: renderTimeline, lipSyncData: lipSync,
      visemeTrackData: visemeData, motionTrackData: motionCaptureData
    });
    const characterRenderStatus = await page.evaluate(() =>
      window.BRAIN_ARENA_3D_ENGINE?.getStatus() || {
        mounted:false, skeletal:false, bones:0, facialRig:false,
        visemeFrames:0, visemeEvents:0, motionCaptureFrames:0
      }
    );
    console.log(`Character renderer: ${characterRenderStatus.mounted ? `Three.js WebGL (${characterRenderStatus.bones} bones)` : "SVG fallback"}`);
    if (characterRenderStatus.visemeFrames < 1) {
      await context.close();
      throw new Error(`Phoneme-informed facial animation was not loaded for ${episode.id}.`);
    }
    if (motionCaptureData && characterRenderStatus.motionCaptureFrames < 1) {
      await context.close();
      throw new Error(`Motion-capture track was supplied but not loaded for ${episode.id}.`);
    }
    if (!characterRenderStatus.mounted && process.env.REQUIRE_WEBGL_3D !== "false") {
      await context.close();
      throw new Error(`Three.js WebGL did not initialize for ${episode.id}; refusing to render/publish a 2D fallback. Set REQUIRE_WEBGL_3D=false only for a deliberate fallback test.`);
    }
    await page.waitForTimeout(25000);
    const video = page.video();
    await context.close();
    const webm = path.join(tempDir,`${episode.id}.webm`);
    await video.saveAs(webm);

    const mp4 = path.join(outDir,`${episode.id}.mp4`);
    await run("ffmpeg",[
      "-y","-i",webm,
      "-i",path.join(audioDir,"music.wav"),
      "-i",path.join(audioDir,"sfx.wav"),
      "-i",path.join(audioDir,"voice.wav"),
      "-filter_complex","[1:a]volume=0.36[music];[2:a]volume=1.08[sfx];[3:a]asplit=3[voice_sc_music][voice_sc_sfx][voice_mix];[music][voice_sc_music]sidechaincompress=threshold=0.025:ratio=5:attack=25:release=260[ducked_music];[sfx][voice_sc_sfx]sidechaincompress=threshold=0.045:ratio=2:attack=8:release=180[ducked_sfx];[ducked_music][ducked_sfx][voice_mix]amix=inputs=3:duration=longest:dropout_transition=0,alimiter=limit=0.95[a]",
      "-map","0:v","-map","[a]",
      "-t","25","-r","30","-c:v","libx264","-preset","veryfast","-crf","23",
      "-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",mp4
    ]);
    manifest.push({
      id:episode.id,file:mp4,title:episode.title,publishTime:episode.publishTime,
      character:episode.character,kind:episode.kind,theme:episode.theme,
      showStyle:episode.showStyle,camera:episode.camera,
      characterRenderer:characterRenderStatus.mounted ? "three-webgl" : "svg-fallback",
      skeletonBones:characterRenderStatus.bones || 0,
      facialRig:!!characterRenderStatus.facialRig,
      lipSyncFrames:characterRenderStatus.lipSyncFrames || 0,
      visemeFrames:characterRenderStatus.visemeFrames || 0,
      visemeEvents:characterRenderStatus.visemeEvents || 0,
      visemeMethod:characterRenderStatus.visemeMethod || visemeData.method,
      motionCaptureFrames:characterRenderStatus.motionCaptureFrames || 0,
      motionCaptureSource:characterRenderStatus.motionCaptureSource || "procedural-acting"
    });
  }
  fs.writeFileSync(path.join(outDir,"manifest.json"),JSON.stringify({
    runDate:payload.runDate,timezone:payload.timezone,episodes:manifest
  },null,2));
} finally {
  await browser.close();
  fs.rmSync(tempDir,{recursive:true,force:true});
}
console.log(`Rendered ${manifest.length} MP4 videos in ${outDir}`);
