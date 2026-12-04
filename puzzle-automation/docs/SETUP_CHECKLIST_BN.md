
# Setup Checklist

- [ ] Extract starter ZIP and upload files to a private GitHub repository.
- [ ] Create Cloudflare D1 database and apply `cloudflare/schema.sql`.
- [ ] Replace D1 `database_id` in `cloudflare/wrangler.toml`.
- [ ] Set Worker secret `AUTOMATION_API_KEY` and deploy Worker.
- [ ] Confirm `/health` endpoint returns `ok: true`.
- [ ] Add `CF_API_BASE` and `CF_AUTOMATION_KEY` to GitHub Secrets.
- [ ] Configure Google OAuth and add YouTube secrets.
- [ ] Configure Meta App/Page permissions and add Facebook secrets.
- [ ] Keep `ENABLE_AUTO_PUBLISH=false`.
- [ ] Run manual workflow with `dry_run=true`.
- [ ] Check generated videos in Actions artifacts.
- [ ] Run a controlled YouTube private test and Facebook Page test.
- [ ] Confirm scheduled publish times and D1 status history.
- [ ] Only then set `ENABLE_AUTO_PUBLISH=true`.
- [ ] After the Android source ZIP is available, integrate the new dashboard without replacing existing upload code.


## Phase 7 — 3D renderer prerequisites
- Confirm Node.js 22 and Python 3.12 are available in the GitHub Actions workflow.
- `npm install` must install the pinned `three` and `esbuild` packages.
- Run `npm run build:3d`; it creates the ignored local bundle `src/render/character-3d.bundle.js`.
- Confirm headless Chromium WebGL/SwiftShader is enabled.
- Keep `REQUIRE_WEBGL_3D=true` for production. The render must stop if Three.js cannot mount.
- First run `workflow_dispatch` with `dry_run=true`; inspect all four MP4s and confirm the manifest reports `characterRenderer: three-webgl`, a non-zero skeleton bone count, facial rig and lip-sync frames.
- Only after manual QA should automatic publishing be enabled.
