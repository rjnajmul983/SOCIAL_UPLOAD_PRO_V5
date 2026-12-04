# Android v4 Integration

The v4 Android integration is now present in the parent repository's native app source.

- App package: `com.socialupload.pro.v5`
- UI: `app/src/main/java/com/socialupload/pro/MainActivity.kt` (`PuzzleAutomationPanel`)
- API client: `app/src/main/java/com/socialupload/pro/PuzzleAutomationApi.kt`
- Encrypted device session storage: `app/src/main/java/com/socialupload/pro/Store.kt`
- Worker API: `cloudflare/src/index.ts`

The APK must not contain `AUTOMATION_API_KEY` or a GitHub token. Pairing is performed with a one-time 20-character code. The Worker returns a 30-day device session; only its SHA-256 hash is stored in D1 and the token is encrypted by Android Keystore on the phone.

The Android app can read daily summary/episodes, read and update pause/live-publish controls, trigger a dry-run render, request an explicitly confirmed live workflow, and open the latest GitHub Actions run.

The app does not yet stream MP4s. Current rendered videos are GitHub Actions artifacts; direct in-app preview/download is planned for a later R2 media-delivery phase.

See `../../docs/V4_ANDROID_CLOUD_SETUP_BN.md` for deployment, pairing, signing and testing instructions.
