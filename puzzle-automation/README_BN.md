# SOCIAL UPLOAD PRO — Puzzle Automation Starter Kit

**Version:** 0.8.0  
**Language:** English content  
**Daily episodes:** 4  
**Platforms:** YouTube Shorts + Facebook Reels  
**Runtime:** Cloud-triggered GitHub Actions + Cloudflare D1 API  
**Video:** 1080×1920, 30 FPS, 25 seconds  
**Audio:** Continuous original music + synchronized sound effects + character voiceover

এই Puzzle Automation project-টি SOCIAL UPLOAD PRO v5 Android app-এর optional cloud control panel-এর সঙ্গে যুক্ত। Cloudflare Worker/D1 deploy না করা পর্যন্ত এই অংশ ব্যবহার করার প্রয়োজন নেই; basic YouTube/Facebook uploader আলাদাভাবে কাজ করতে পারে।

## এই প্যাকেজে কী আছে

- Original HTML/CSS/JavaScript animated puzzle scene
- Four original cartoon hosts with Three.js/WebGL procedural 3D characters, skeletal rigging, facial animation and SVG fallback
- Date-seeded puzzle candidate generator with ten puzzle families and 160 daily candidates
- Cloudflare D1-backed duplicate reservation and episode history
- Playwright video renderer
- FFmpeg MP4 encoder
- Python standard-library procedural music and timeline-synchronized SFX generator
- Four rotating visual themes: Neon Lab, Space, Jungle and Mystery
- Puzzle-specific acting reactions, animated particle field and no-spoiler comment CTA bursts
- Shared 25-second scene/audio timeline; locked vertical composition with no camera cuts
- Character acting choreography: entrance, glance, lean-in, shrug, surprise, point, jump, cheer and laugh; optional MediaPipe pose retargeting
- Dynamic puzzle-family voice hooks, comment CTA and per-episode publishing metadata
- YouTube resumable uploader with scheduled publishing
- Facebook Reels three-phase uploader with scheduled publishing
- GitHub Actions daily workflow and validation workflow
- Bangla manual setup guides

## গুরুত্বপূর্ণ সীমাবদ্ধতা

1. **শূন্য টাকা খরচ নিশ্চিত নয়।** GitHub Free private repositories-এর Actions allowance 2,000 minutes/month; Cloudflare Free-এর নিজস্ব CPU/request limits আছে। Rendering time ও account usage মেপে নিতে হবে।
2. GitHub Actions-এর scheduled workflow নির্দিষ্ট মিনিটে চলার নিশ্চয়তা দেয় না। এটি best-effort scheduler।
3. YouTube API দিয়ে Shorts Music Library-এর জনপ্রিয় গান বেছে নেওয়া যায় না। এই প্যাকেজে নিজের কোডে তৈরি original procedural music ও SFX যুক্ত হয়।
4. Facebook Page Reel publishing-এর জন্য Meta App, Page Access Token ও প্রয়োজনীয় permission/approval লাগবে।
5. YouTube-এর scheduled publish-এর জন্য ভিডিও Private অবস্থায় upload করে `status.publishAt` সেট করা হয়।
6. প্রথমে `ENABLE_AUTO_PUBLISH=false` থাকবে। API credentials এবং test upload যাচাই না করা পর্যন্ত automatic public publishing চালু করবে না।
7. `YT_PRIVACY_STATUS` অবশ্যই `private` রাখুন; scheduled publish API-এর জন্য এটি প্রয়োজন।
8. এই starter-এর visual characters vector prototypes। Production-এর আগে character art, expression এবং animation review করতে হবে।

## দ্রুত শুরু

1. ZIP extract করুন।
2. পুরো folder-এর contents একটি **private GitHub repository**-তে upload করুন।
3. `docs/GITHUB_SETUP_BN.md` অনুসরণ করুন।
4. Cloudflare D1 Worker deploy করুন।
5. YouTube ও Facebook credentials GitHub Actions Secrets-এ যোগ করুন।
6. প্রথমে manual workflow-তে `dry_run=true` দিয়ে পরীক্ষা করুন।
7. Test MP4 ঠিক হলে এবং account authorization সফল হলে `ENABLE_AUTO_PUBLISH=true` দিন।

## Local preview

Node.js 22, Python 3.12 এবং FFmpeg ইনস্টল করে:

```bash
npm install
npx playwright install chromium
sudo apt-get install ffmpeg espeak-ng
python -m pip install -r requirements.txt
npm test
node src/puzzles/generate.mjs --out output/episodes.json
node src/render/render-day.mjs --input output/episodes.json --output output/videos
python src/validate/validate.py --directory output/videos
```

HTML scene সরাসরি preview করতে `src/render/template.html` browser-এ খুলুন। এটি static preview; video render script episode data inject করে।

## Daily workflow

- GitHub cron: `18:30 UTC` = পরের দিন `00:30 Asia/Dhaka`
- Episode publish times: `10:00`, `13:00`, `17:00`, `21:00` Asia/Dhaka
- ৪টি Episode × ২টি platform = সর্বোচ্চ ৮টি publishing jobs/day
- YouTube ও Facebook আলাদাভাবে status report করে।

## Security

- কোনো token বা secret source code-এ লিখবেন না।
- `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`, `META_PAGE_ACCESS_TOKEN`, `AUTOMATION_API_KEY` কখনো ChatGPT বা public repository-তে পাঠাবেন না।
- GitHub repository private রাখুন।
- Cloudflare Worker-এ `AUTOMATION_API_KEY` secret হিসেবে সেট করুন।
- YouTube OAuth refresh token revoke/expire হলে নতুন authorization প্রয়োজন হবে।


## Phase 3 — Cinematic Cartoon Show Engine
- Four rotating visual worlds: Neon Lab, Space, Jungle and Mystery
- Puzzle-specific character reactions, cinematic lighting, floating particles and scene bursts
- Shared 25-second timeline synchronizes scene changes with original procedural music and sound effects
- Locked vertical camera composition retained; no camera cuts
- See `docs/PHASE_3_CINEMATIC_ENGINE.md` for validation steps


## Phase 4 — Voice & No-Spoiler Audio Upgrade
- Published videos never reveal the correct answer or explanation; the private answer key is removed before browser rendering.
- A comment-your-answer CTA replaces the answer reveal card.
- Continuous 25-second background music, denser/louder original SFX, popup sounds and five synchronized countdown ticks.
- Character dialogue is synthesized locally: Piper neural TTS when configured, otherwise free eSpeak NG fallback.
- Voice-synchronized mouth animation; background music ducks under dialogue; final limiter prevents clipping.
- See `docs/PHASE_4_VOICE_AUDIO_NO_SPOILERS_BN.md` and `docs/PHASE_4_QA_REPORT_BN.md`.

**Phase 4 content rule:** Published video has no answer reveal or explanation. The video asks viewers to comment their guess. Full-length music, loud popup/countdown SFX and character dialogue are synchronized across 25 seconds.


## Phase 5 — Intelligent Puzzle & Character Acting Engine
- Character entrance, wave, glance, lean-in, shrug, surprise, point, jump, cheer and laugh choreography
- Ten puzzle families and a 160-candidate daily generation pool
- Daily selection uses four different puzzle families; persistent cross-day no-repeat relies on Cloudflare reservation being configured
- Puzzle-specific spoken hooks, comment CTA and metadata
- No-answer/no-explanation video protection remains in place
- See `docs/PHASE_5_INTELLIGENT_PUZZLE_ACTING_BN.md`


## Phase 6 — Premium Cartoon Production Engine
- Four original layered SVG environments: Neon Lab, Space, Jungle and Mystery
- Specular character material pass, richer shadows and 2.5D depth
- Ten puzzle-family-specific dimensional SVG props
- Elliptical stage platform, parallax environment and themed rim lighting
- Offline assets; no remote image, font or API dependency
- See `docs/PHASE_6_PREMIUM_CARTOON_ENGINE_BN.md` and `docs/PHASE_6_QA_REPORT_BN.md`

### Phase 6 one-file preview
Open `previews/Brain_Arena_Phase6_Premium_Preview.html` directly in Chrome. It is a standalone visual preview with inline CSS, SVG and JavaScript; it does not need internet. This preview does not include the final mixed audio track.


## Phase 7 — True 3D Character & Animation Engine
- Three.js/WebGL 3D character models for Professor Pixel, Brainy, Detective Dot and Glitch Bot
- Shared skeletal rig and SkinnedMesh body/limb parts
- Bone-driven eye, brow and jaw controls; expressions and blink
- Voice-WAV amplitude envelope extracted at 30fps for dialogue-synchronized mouth motion
- Ten animated 3D puzzle prop families and prop response during pointing gestures
- Local npm bundling; no Three.js CDN dependency; SVG fallback if WebGL is unavailable
- Build: `npm install && npm run build:3d`; QA: `npm test`
- See `docs/PHASE_7_TRUE_3D_CHARACTER_ENGINE_BN.md` and `docs/PHASE_7_QA_REPORT_BN.md`

Phase 7 first-run: run `npm install`, then `npm run build:3d`, then `npm test`. The full renderer builds the bundle automatically before video capture. Production uses `REQUIRE_WEBGL_3D=true`; it stops if WebGL fails rather than publishing a 2D fallback. A local 3D preview requires the generated bundle; it is not a prebuilt single-file HTML in this package.
To create a standalone, silent 3D visual preview after dependencies are installed, run `npm run preview:3d`; it writes `previews/Brain_Arena_Phase8_Advanced_Facial_Mocap_Preview.html`.


## Phase 8 — Advanced Facial Animation & Motion Capture
- 12 IPA-derived viseme shapes: MBP, FV, TH, AA, EE, IH, OH, OO, SH, KG, L and REST
- Actual voice-WAV waveform gates 30fps viseme frames; text phonemes are duration-fitted to each generated voice line
- Three.js lip meshes, tongue, mouth cavity and jaw blend controls with coarticulation smoothing
- Natural automatic blinking and expression-aware facial movement
- Optional local MediaPipe Pose video capture and body retargeting to the Three.js rig
- Render with `--motion-track output/motion-track.json` to apply captured body movement; without it, procedural acting continues
- See `docs/PHASE_8_ADVANCED_FACIAL_MOCAP_BN.md` and `docs/PHASE_8_QA_REPORT_BN.md`

### Phase 8 local setup
```bash
npm install
npx playwright install chromium
sudo apt-get install ffmpeg espeak-ng
python -m pip install -r requirements.txt
npm test
npm run build:3d
npm run preview:3d
```

For optional local video motion capture:
```bash
python -m pip install -r requirements-mocap.txt
python src/mocap/capture_mediapipe.py --input input/host-performance.mp4 --out output/pose-landmarks.json --fps 30
python src/mocap/retarget_mediapipe.py --input output/pose-landmarks.json --out output/motion-track.json --fps 30
```

The phoneme-to-viseme timing is an IPA-based estimate fitted to the generated voice-line duration and gated by the audio waveform; it is not neural forced alignment. MediaPipe capture is optional and is not required by the cloud daily workflow.
