# V5 Clean Start — Account & Signing Setup

## Signing model

The first workflow creates a brand-new keystore in the GitHub runner and signs the first APK with it. It uploads the APK and a separate private-key backup artifact. The next-build workflow refuses to run until the new secret `SOCIAL_UPLOAD_PRO_V5_KEYSTORE_B64` is configured and validates that the secret contains a `PrivateKeyEntry` under alias `androiddebugkey` with store/key password `android`.

The old `DEBUG_KEYSTORE_B64` secret is never read by either v5 workflow.

## Package identity

`com.socialupload.pro.v5` is deliberately separate from `com.socialupload.pro`. The old app can remain installed while the v5 app is tested. Android data and authorization tokens are isolated; connect accounts again in v5.

## OAuth

The new Google Android OAuth client must match the v5 package ID and the new certificate SHA-1 printed in the first APK artifact. The Android source requests YouTube upload and read-only scopes.

Facebook publishing uses a Page Access Token, not a Facebook password or a personal-user token. The token must resolve to a Facebook Page and have the Page publishing permissions required by the Graph API operations used in `FacebookPostApi.kt` and `PublishApi.kt`.

## Safety

- Keep the private key and Base64 value out of source control and chat.
- Do not run the bootstrap workflow more than once.
- Do not install an APK if the signature verification step fails.
- Keep cloud live publishing disabled until a dry run and controlled test are reviewed.
