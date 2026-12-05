# বাংলা IQ ভিডিও ইঞ্জিন v1 — পরিবর্তনের বিবরণ

## কেন পুরোনো ইঞ্জিন বদলানো হয়েছে

আগের renderer প্রতিটি ভিডিওর জন্য TTS voice, lip-sync, viseme এবং 3D character engine বাধ্যতামূলক করেছিল। ২৫ সেকেন্ডের audio-র সঙ্গে browser-recorded video duration না মেলায় ছোট video stream-ও তৈরি হয়েছিল। নতুন renderer-এ এগুলো বাদ দিয়ে deterministic frame capture করা হয়েছে।

## নতুন ফাইল

- `src/render/quiz-player.js`: Intro, question, options, countdown, answer reveal ও outro-এর frame-time rendering।
- `src/tests/video-pipeline.test.mjs`: নতুন renderer-এর regression test।

## প্রতিস্থাপিত ফাইল

- `src/puzzles/generate.mjs`: বাংলা puzzle content, ১০টি category এবং D1 reservation version `bangla-iq-v1`।
- `src/render/template.html`: character-free বাংলা quiz layout।
- `src/render/style.css`: নতুন premium vertical design।
- `src/render/timeline.json`: ২৫ সেকেন্ডের quiz timeline।
- `src/render/render-day.mjs`: ১৪টি timed keyframe → FFmpeg cinematic push-in → ৩০ FPS MP4।
- `src/audio/generate_audio.py`: original instrumental emotional BGM ও SFX; voice track নেই।
- `src/validate/validate.py`: strict video/audio duration, resolution, FPS, codec এবং stereo checks।
- `.github/workflows/daily-puzzle.yml`: Bengali font install এবং manual dry-run precedence fix।
- `package.json`: নতুন regression test script।

## Answer reveal

সঠিক উত্তর ও ব্যাখ্যা browser renderer-এ দেওয়া হয়, কিন্তু দৃশ্যমান হয় শুধু `t >= 15s` হলে। প্রথম ১০ সেকেন্ড countdown-এর আগে প্রশ্ন ও অপশন দেখা যায়।

## Audio

Music এবং SFX দুটিই Python standard library দিয়ে তৈরি। কোনো voice/TTS/third-party song নেই। BGM stereo WAV; FFmpeg final MP4-এ AAC 44.1 kHz encode করে।

## Cloud/Android compatibility

Cloudflare Worker API, D1 schema, pairing/session model এবং Android application source এই video-engine change-এ অপরিবর্তিত রাখা হয়েছে। D1-এ puzzle no-repeat reservation-এর জন্য নতুন reservation namespace ব্যবহৃত হয়, যাতে আগের reservation rows overwrite না হয়।

## Verification boundary

Local source tests এবং একটি sample MP4 render/ffprobe validation পাস না করা পর্যন্ত GitHub Actions-এ live publishing চালু করা যাবে না। YouTube/Meta live credentials বা actual account upload এখানে ব্যবহার করা হয়নি।
