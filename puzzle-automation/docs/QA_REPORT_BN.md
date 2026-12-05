# QA Report — Bangla IQ Video Engine v1

## Implemented

- প্রতিটি ভিডিওতে একটি মাত্র বাংলা IQ প্রশ্ন ও চারটি অপশন।
- Intro text: “আপনার IQ পরীক্ষা করা হচ্ছে!”
- ১০ সেকেন্ডের দৃশ্যমান countdown; ১৫ সেকেন্ডে উত্তর ও ব্যাখ্যা প্রকাশ।
- দৈনিক চারটি ভিন্ন category; generator-এ ১০টি puzzle family।
- Voice-over/TTS/Dialogue/Lip-sync/3D character renderer active pipeline থেকে বাদ।
- Original emotional instrumental BGM ও synchronized SFX।
- ১৪টি timed keyframe থেকে FFmpeg ৩০ FPS video তৈরি।
- Manual workflow dry-run precedence ঠিক করা হয়েছে; `dry_run=true` live upload করতে পারবে না।
- Bengali font ও emoji font CI runner-এ install/verify করা হয়।

## Automated test results

- Node regression tests: ১৫টি pass (generator, video pipeline, Worker smoke test, v5 integration)।
- Python tests: ৩টি pass (audio generation, publishing safety controls)।
- Four generated MP4 files passed strict validation:
  - 1080×1920;
  - 25.00 seconds;
  - 30 FPS;
  - H.264 + stereo AAC;
  - 44.1 kHz audio;
  - A/V duration mismatch within 0.12 seconds.

## Manual visual checks

- Intro text readable in vertical 1080×1920.
- Question and four options readable.
- Countdown visible.
- Correct answer highlighted only after countdown.
- Bengali explanation visible after answer reveal.
- No voice-over or character dialogue in the generated MP4s.

## Not performed

- No live YouTube or Facebook upload was attempted.
- No Cloudflare Worker/D1 redeploy was performed because this update does not change Worker code or database schema.
- No Android APK rebuild was performed because the Android app/API source was not changed.
- The exact Node Playwright command could not be executed in this offline workspace because npm registry access was unavailable. The same HTML/CSS/JS, Chromium screenshots, timed keyframes, BGM/SFX and FFmpeg encoding path was rendered with the installed Chromium/Playwright runtime and all four MP4s passed `validate.py`. GitHub Actions installs the Node Playwright dependency for the committed Node renderer.

## Release recommendation

Upload/commit the updated source, run the GitHub workflow with `dry_run=true`, inspect all four Actions artifacts, and only then separately enable live publishing.
