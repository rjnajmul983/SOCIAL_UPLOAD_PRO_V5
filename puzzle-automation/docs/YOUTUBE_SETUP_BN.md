# YouTube API Setup

## Google Cloud

1. Google Cloud Console-এ একটি project তৈরি করুন।
2. YouTube Data API v3 enable করুন।
3. OAuth consent screen configure করুন।
4. OAuth Client ID তৈরি করুন।
5. YouTube upload scope ব্যবহার করুন:
   `https://www.googleapis.com/auth/youtube.upload`
6. Offline access-সহ refresh token সংগ্রহ করুন।
7. `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` GitHub Actions Secrets-এ রাখুন।

## Scheduled publishing

এই starter:
- `videos.insert` resumable upload ব্যবহার করে।
- `snippet.title`, `snippet.description`, `snippet.tags` পাঠায়।
- `status.privacyStatus=private` এবং `status.publishAt` সেট করে।
- `publishAt` ISO 8601 UTC timestamp।

YouTube API documentation: https://developers.google.com/youtube/data/reference/rest/v3/videos/insert  
Video status: https://developers.google.com/youtube/data/reference/rest/v3/videos

## গুরুত্বপূর্ণ

- `publishAt` সেট করতে ভিডিও Private হতে হবে এবং আগে কখনো Published হওয়া যাবে না।
- OAuth consent screen Testing mode-এ থাকলে refresh token-এর মেয়াদ সীমিত হতে পারে। Production OAuth consent ও Google verification requirements পরীক্ষা করুন।
- কিছু unverified API projects-এর upload visibility restrictions থাকতে পারে। প্রথমে Private test upload করুন।
- YouTube Shorts Music Library-এর popular tracks এই API দিয়ে নির্বাচন করা যায় না। Starter-এ generated original background music ও SFX থাকবে।
