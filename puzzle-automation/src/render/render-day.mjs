import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, "../..");
const args = process.argv.slice(2);
const get = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const input = get("--input", path.join(project, "output/episodes.json"));
const outDir = get("--output", path.join(project, "output/videos"));
const OUTPUT_FPS = 30;
const DURATION = 25;
const WIDTH = 1080;
const HEIGHT = 1920;
const timeline = JSON.parse(fs.readFileSync(path.join(here, "timeline.json"), "utf8"));
const payload = JSON.parse(fs.readFileSync(input, "utf8"));

if (Math.abs(Number(timeline.duration) - DURATION) > 0.001) throw new Error("Render timeline must be exactly 25 seconds.");
if (!Array.isArray(payload.episodes) || payload.episodes.length !== 4) throw new Error("Exactly four daily quiz episodes are required.");
fs.mkdirSync(outDir, { recursive: true });
for (const name of fs.readdirSync(outDir)) {
  if (name.endsWith(".mp4") || name === "manifest.json") fs.rmSync(path.join(outDir, name), { force: true });
}
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "social-upload-bangla-iq-"));
const templateSource = fs.readFileSync(path.join(here, "template.html"), "utf8");
const styleSource = fs.readFileSync(path.join(here, "style.css"), "utf8");
const playerSource = fs.readFileSync(path.join(here, "quiz-player.js"), "utf8");
const htmlSource = templateSource
  .replace('<link rel="stylesheet" href="./style.css">', `<style>${styleSource}</style>`)
  .replace('<script src="./quiz-player.js"></script>', `<script>${playerSource}</script>`);
if (htmlSource === templateSource) throw new Error("Could not inline the local quiz template assets.");

function run(command, argv) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, argv, { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error(`${command} exited with code ${code}`)));
  });
}

function timedKeyframes() {
  const shots = [
    { label: "intro", time: 1.25, duration: 2.5 },
    { label: "question", time: 3.75, duration: 2.5 }
  ];
  for (let second = 0; second < 10; second++) {
    shots.push({ label: `countdown-${10 - second}`, time: 5.5 + second, duration: 1.0 });
  }
  shots.push({ label: "answer", time: 18.75, duration: 7.5 });
  shots.push({ label: "outro", time: 23.75, duration: 2.5 });
  const total = shots.reduce((sum, shot) => sum + shot.duration, 0);
  if (Math.abs(total - DURATION) > 0.001) throw new Error(`Keyframe durations add up to ${total}s, not ${DURATION}s.`);
  return shots;
}

async function encodeKeyframes(page, episode, audioDir, episodeDir, mp4Path) {
  const shots = timedKeyframes();
  const concatPath = path.join(episodeDir, "frames.txt");
  const lines = [];
  for (const [index, shot] of shots.entries()) {
    await page.evaluate(time => window.renderAt(time), shot.time);
    const imagePath = path.join(episodeDir, `${String(index).padStart(2, "0")}-${shot.label}.jpg`);
    await page.screenshot({ path: imagePath, type: "jpeg", quality: 94, animations: "disabled" });
    lines.push(`file '${imagePath.replaceAll("'", "'\\''")}'`);
    lines.push(`duration ${shot.duration.toFixed(3)}`);
  }
  // The concat demuxer applies the final duration to the preceding image only
  // when another file follows; repeat the last still and trim at 25 seconds.
  const finalImage = path.join(episodeDir, `${String(shots.length - 1).padStart(2, "0")}-${shots.at(-1).label}.jpg`);
  lines.push(`file '${finalImage.replaceAll("'", "'\\''")}'`);
  fs.writeFileSync(concatPath, `${lines.join("\n")}\n`, "utf8");

  await run("ffmpeg", [
    "-hide_banner", "-loglevel", "warning", "-y",
    "-f", "concat", "-safe", "0", "-i", concatPath,
    "-i", path.join(audioDir, "music.wav"),
    "-i", path.join(audioDir, "sfx.wav"),
    "-filter_complex", "[1:a]volume=0.90[music];[2:a]volume=0.55[sfx];[music][sfx]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.92[a]",
    "-map", "0:v", "-map", "[a]",
    "-t", String(DURATION),
    "-vf", `fps=${OUTPUT_FPS},zoompan=z='min(zoom+0.00002,1.015)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${WIDTH}x${HEIGHT}:fps=${OUTPUT_FPS},format=yuv420p`,
    "-fps_mode", "cfr", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19",
    "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
    "-movflags", "+faststart",
    "-metadata", `title=${episode.title}`,
    "-metadata:s:a:0", "language=und",
    mp4Path
  ]);
  return shots.length;
}

let browser;
const manifest = [];
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1, locale: "bn-BD" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent(htmlSource, { waitUntil: "load" });
  await page.evaluate(async () => { await document.fonts.ready; return true; });

  for (const episode of payload.episodes) {
    if (!Array.isArray(episode.choices) || episode.choices.length !== 4) throw new Error(`${episode.id} must have exactly four choices.`);
    if (!episode.choices.includes(episode.answer)) throw new Error(`${episode.id} answer does not match any option.`);
    if (!episode.prompt || !episode.explanation || !episode.category) throw new Error(`${episode.id} is missing quiz content.`);
    console.log(`Rendering Bengali IQ quiz ${episode.id}: ${episode.category}`);

    const episodeDir = path.join(tempDir, episode.id);
    const audioDir = path.join(episodeDir, "audio");
    fs.mkdirSync(audioDir, { recursive: true });
    await run("python", [
      path.join(project, "src/audio/generate_audio.py"),
      "--theme", String(episode.sequence),
      "--kind", String(episode.kind || "logic"),
      "--timeline", path.join(here, "timeline.json"),
      "--out", audioDir
    ]);

    // The answer is available to the renderer but appears only after t=15s.
    // No voice, speech synthesis, facial animation, or character asset is loaded.
    const videoEpisode = {
      id: episode.id,
      sequence: episode.sequence,
      category: episode.category,
      kind: episode.kind,
      prompt: episode.prompt,
      visual: episode.visual || "",
      visualGrid: episode.visualGrid || [],
      choices: episode.choices,
      answer: episode.answer,
      explanation: episode.explanation,
      theme: episode.theme || "aurora"
    };
    await page.evaluate(value => window.startEpisode(value), videoEpisode);
    if (pageErrors.length) throw new Error(`Browser renderer error: ${pageErrors.join(" | ")}`);

    const mp4Path = path.join(outDir, `${episode.id}.mp4`);
    const keyframeCount = await encodeKeyframes(page, episode, audioDir, episodeDir, mp4Path);
    if (pageErrors.length) throw new Error(`Browser renderer error: ${pageErrors.join(" | ")}`);
    manifest.push({
      id: episode.id,
      file: path.basename(mp4Path),
      title: episode.title,
      publishTime: episode.publishTime,
      category: episode.category,
      kind: episode.kind,
      durationSeconds: DURATION,
      width: WIDTH,
      height: HEIGHT,
      frameRate: OUTPUT_FPS,
      keyframeCount,
      renderMode: "timed-keyframes-with-cinematic-push-in",
      audio: "original-emotional-cinematic-instrumental-bgm",
      voiceover: false,
      answerRevealSeconds: Number(timeline.answerReveal)
    });
  }
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify({
    runDate: payload.runDate,
    timezone: payload.timezone,
    format: "social-upload-bangla-iq-v1",
    durationSeconds: DURATION,
    resolution: `${WIDTH}x${HEIGHT}`,
    frameRate: OUTPUT_FPS,
    voiceover: false,
    episodes: manifest
  }, null, 2));
  await context.close();
} finally {
  if (browser) await browser.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
console.log(`Rendered ${manifest.length} Bengali IQ quiz videos (${WIDTH}x${HEIGHT}, ${DURATION}s, no voice-over).`);
