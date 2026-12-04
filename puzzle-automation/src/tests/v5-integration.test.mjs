import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = p => fs.readFileSync(path.resolve(root, p), "utf8");
const worker = read("cloudflare/src/index.ts");
const migration = read("cloudflare/migrations/0002_v4_device_control.sql");
const dailyWorkflow = read("../.github/workflows/daily-puzzle.yml");
const bootstrapWorkflow = read("../.github/workflows/01-bootstrap-v5-signing.yml");
const buildWorkflow = read("../.github/workflows/02-build-v5.yml");
const api = read("../app/src/main/java/com/socialupload/pro/v5/PuzzleAutomationApi.kt");
const activity = read("../app/src/main/java/com/socialupload/pro/v5/MainActivity.kt");
const store = read("../app/src/main/java/com/socialupload/pro/v5/Store.kt");
const gradle = read("../app/build.gradle.kts");

test("v5 Worker implements single-use pairing and hashed revocable sessions", () => {
  for (const token of ["/v1/pairing-codes", "/v1/auth/pair", "/v1/auth/revoke", "device_pairing_codes", "device_sessions", "crypto.subtle.digest", "expiresAt"]) {
    assert.ok(worker.includes(token), `missing Worker feature ${token}`);
  }
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS device_pairing_codes"));
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS device_sessions"));
});

test("v5 Worker keeps GitHub PAT and automation key server-side", () => {
  assert.ok(worker.includes("GITHUB_TOKEN"));
  assert.ok(worker.includes("AUTOMATION_API_KEY"));
  assert.ok(worker.includes("/actions/workflows/daily-puzzle.yml/dispatches"));
  assert.ok(!api.includes("AUTOMATION_API_KEY"));
  assert.ok(!api.includes("GITHUB_TOKEN"));
});

test("v5 Android API supports pair, summary, episodes, controls and workflow dispatch", () => {
  for (const endpoint of ["/v1/auth/pair", "/v1/summary", "/v1/episodes", "/v1/control/settings", "/v1/control/run", "/v1/control/status"]) {
    assert.ok(api.includes(endpoint), `missing Android API endpoint ${endpoint}`);
  }
  assert.ok(api.includes("parsed.isHttps"));
});

test("v5 Android dashboard is integrated and persists its session encrypted", () => {
  for (const feature of ["Puzzle Automation", "Generate now", "Pause daily automation", "Allow live publishing", "Publish now (YouTube + Facebook)", "Open GitHub Actions run"]) {
    assert.ok(activity.includes(feature), `missing dashboard feature ${feature}`);
  }
  assert.ok(store.includes("savePuzzleSession(token: String)"));
  assert.ok(store.includes("encrypt(token)"));
  assert.ok(store.includes("decrypt(it)"));
});

test("v5 Android app has its own package, storage namespace and version", () => {
  assert.ok(gradle.includes('applicationId = "com.socialupload.pro.v5"'));
  assert.ok(gradle.includes('namespace = "com.socialupload.pro.v5"'));
  assert.ok(gradle.includes("versionCode = 5"));
  assert.ok(gradle.includes('versionName = "5.0.0-alpha"'));
  assert.ok(store.includes('getSharedPreferences("accounts_v5"'));
  assert.ok(store.includes('"social-upload-pro-v5"'));
});

test("v5 bootstrap creates a new key and signs the first APK without old secrets", () => {
  assert.ok(bootstrapWorkflow.includes("keytool -genkeypair"));
  assert.ok(bootstrapWorkflow.includes("SOCIAL-UPLOAD-PRO-v5-KEY-BACKUP-PRIVATE"));
  assert.ok(bootstrapWorkflow.includes("SOCIAL_UPLOAD_PRO_V5_KEYSTORE_B64"));
  assert.ok(bootstrapWorkflow.includes("SOCIAL-UPLOAD-PRO-v5-BOOTSTRAP-APK"));
  assert.ok(!bootstrapWorkflow.includes("secrets.DEBUG_KEYSTORE_B64"));
});

test("v5 persistent build validates the new key and APK signature", () => {
  assert.ok(buildWorkflow.includes("SOCIAL_UPLOAD_PRO_V5_KEYSTORE_B64"));
  assert.ok(buildWorkflow.includes("PrivateKeyEntry"));
  assert.ok(buildWorkflow.includes("APK signing certificate differs from the persistent v5 keystore"));
  assert.ok(buildWorkflow.includes("SOCIAL-UPLOAD-PRO-v5-APK"));
  assert.ok(!buildWorkflow.includes("secrets.DEBUG_KEYSTORE_B64"));
});

test("daily workflow remains gated behind Cloudflare and explicit automation opt-in", () => {
  assert.ok(dailyWorkflow.includes("ENABLE_DAILY_AUTOMATION == 'true'"));
  assert.ok(dailyWorkflow.includes("Read Cloud automation controls"));
  assert.ok(dailyWorkflow.includes("steps.controls.outputs.paused != 'true'"));
  assert.ok(dailyWorkflow.includes("publish_requested"));
  assert.ok(dailyWorkflow.includes("AUTOMATION_PUBLISH_ENABLED"));
  assert.ok(dailyWorkflow.includes("puzzle-automation/output/"));
});
