# Facebook Reels Publishing Setup

## Meta Developer App

1. Meta for Developers-এ Developer App তৈরি করুন।
2. App-এ প্রয়োজনীয় Facebook Login / Page publishing capability যোগ করুন।
3. আপনার Facebook Page নির্বাচন করুন।
4. Page Access Token সংগ্রহ করুন।
5. প্রয়োজনীয় permissions ও access level যাচাই করুন:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
6. Page ID ও Page Access Token GitHub Actions Secrets-এ রাখুন।

## Reels publishing flow

Starter Meta Graph API-এর Reels flow ব্যবহার করে:

1. `POST /{page_id}/video_reels` with `upload_phase=start`
2. `POST https://rupload.facebook.com/video-upload/{version}/{video_id}` with binary MP4, `Authorization: OAuth ...`, `offset: 0`, `file_size`, `Content-Type: application/octet-stream`
3. `POST /{page_id}/video_reels` with `upload_phase=finish`, `video_state=SCHEDULED`, `scheduled_publish_time`, title, description
4. Optional status check: `GET /{video_id}?fields=status`

Official references:
- https://developers.facebook.com/docs/graph-api/reference/page/video_reels
- https://www.postman.com/meta/facebook/documentation/r56bjfd/facebook-api

## সতর্কতা

- Publishing only targets a Facebook Page, not a personal profile.
- App Review / Advanced Access may be required depending on the app and Page.
- Scheduled Reels must be tested on the actual Page and current Graph API version before production.
- The code reports `scheduled` after a successful finish request; it does not claim that the Reel is already publicly visible.
