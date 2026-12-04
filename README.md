# SOCIAL UPLOAD PRO v5.0.0-alpha — Clean Start

A fresh Android install and signing identity for the SOCIAL UPLOAD PRO creator studio.

## Android app

- Application ID: `com.socialupload.pro.v5` (separate install; old app can remain installed)
- Version: `5.0.0-alpha` / versionCode `5`
- Native Android / Kotlin / Jetpack Compose / WorkManager
- YouTube: Google authorization flow with YouTube upload/read scopes
- Facebook: Facebook Page Access Token connection (never enter a Facebook password in the app)
- Bulk video selection, background upload queue, progress/history, retry/resume, Wi-Fi-only option
- Native YouTube and Facebook Reel scheduling
- Facebook Page text/photo/Story/Reel publishing tools supported by the included API layer
- Offline metadata/title/caption generator
- Optional Cloudflare Puzzle Automation panel; not required for the basic Android build or manual account connections

## Signing: important

This is a new app ID and a new signing key. It does not reuse `DEBUG_KEYSTORE_B64` or any old v3/v4 keystore.

1. Run the workflow **01 - Bootstrap SOCIAL UPLOAD PRO v5 signing (run once)** exactly once.
2. Download both artifacts:
   - `SOCIAL-UPLOAD-PRO-v5-BOOTSTRAP-APK`
   - `SOCIAL-UPLOAD-PRO-v5-KEY-BACKUP-PRIVATE`
3. Save `social-upload-pro-v5.keystore` privately and offline.
4. Create the new repository secret `SOCIAL_UPLOAD_PRO_V5_KEYSTORE_B64` from the Base64 contents of that file.
5. All later updates must use **02 - Build SOCIAL UPLOAD PRO v5 (persistent signing)**.

Never run the bootstrap workflow again after the new secret exists. Never commit or share the keystore or Base64 value.

## Account connection

- YouTube uses Google authorization in the app. Register an Android OAuth client in Google Cloud for package `com.socialupload.pro.v5` and the SHA-1 shown in `signing-fingerprint-v5.txt` from the first build artifact. Enable YouTube Data API v3 and grant the requested YouTube scopes.
- Facebook connection requires a Facebook **Page Access Token** with Page publishing permissions. The app does not ask for or store a Facebook password. Obtain the Page token through Meta's approved developer tooling and paste it into the Page token field.

## Optional cloud automation

The daily puzzle workflow is included but scheduled execution remains disabled unless the repository variable `ENABLE_DAILY_AUTOMATION=true` is explicitly set. Cloudflare and publishing secrets are optional and are not needed to build or use the basic Android uploader.

Keep live publishing disabled until dry-run output and a controlled private test are reviewed.

## Build verification

The source archive is not a prebuilt APK. GitHub Actions installs the Android SDK/Gradle, runs unit tests, assembles the APK, verifies its certificate against the same key used by Gradle, and uploads the APK only after verification succeeds.
