import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const root = process.cwd();

class FakeD1 {
  constructor() { this.codes = new Map(); this.sessions = new Map(); this.settings = null; }
  prepare(sql) { return new FakeStatement(this, sql); }
}

class FakeStatement {
  constructor(db, sql) { this.db = db; this.sql = sql.replace(/\s+/g, " ").trim(); this.args = []; }
  bind(...args) { this.args = args; return this; }
  async run() {
    const { db, sql: s, args: a } = this;
    if (s.startsWith("DELETE FROM device_pairing_codes")) {
      let changes = 0;
      for (const [key, row] of db.codes) if (row.expires_at <= a[0] || row.consumed_at !== null) { db.codes.delete(key); changes++; }
      return { meta: { changes } };
    }
    if (s.startsWith("DELETE FROM device_sessions")) {
      let changes = 0;
      for (const [key, row] of db.sessions) if (row.expires_at <= a[0] || row.revoked_at !== null) { db.sessions.delete(key); changes++; }
      return { meta: { changes } };
    }
    if (s.startsWith("INSERT INTO device_pairing_codes")) {
      db.codes.set(a[0], { code_hash: a[0], expires_at: a[1], consumed_at: null });
      return { meta: { changes: 1 } };
    }
    if (s.startsWith("UPDATE device_pairing_codes")) {
      const row = db.codes.get(a[1]);
      if (row && row.consumed_at === null && row.expires_at > a[2]) { row.consumed_at = a[0]; return { meta: { changes: 1 } }; }
      return { meta: { changes: 0 } };
    }
    if (s.startsWith("INSERT INTO device_sessions")) {
      db.sessions.set(a[0], { token_hash: a[0], device_name: a[1], expires_at: a[2], revoked_at: null });
      return { meta: { changes: 1 } };
    }
    if (s.startsWith("UPDATE device_sessions")) {
      const row = db.sessions.get(a[1]);
      if (row && row.revoked_at === null) { row.revoked_at = a[0]; return { meta: { changes: 1 } }; }
      return { meta: { changes: 0 } };
    }
    if (s.startsWith("INSERT OR IGNORE INTO control_settings")) {
      if (!db.settings) db.settings = { paused: 0, publish_enabled: 0 };
      return { meta: { changes: 1 } };
    }
    if (s.startsWith("UPDATE control_settings")) {
      db.settings = { paused: a[0], publish_enabled: a[1] };
      return { meta: { changes: 1 } };
    }
    throw new Error(`Unhandled D1 run: ${s}`);
  }
  async first() {
    const { db, sql: s, args: a } = this;
    if (s.startsWith("SELECT code_hash FROM device_pairing_codes")) {
      const row = db.codes.get(a[0]);
      return row && row.consumed_at === null && row.expires_at > a[1] ? { code_hash: row.code_hash } : null;
    }
    if (s.startsWith("SELECT token_hash FROM device_sessions")) {
      const row = db.sessions.get(a[0]);
      return row && row.revoked_at === null && row.expires_at > a[1] ? { token_hash: row.token_hash } : null;
    }
    if (s.startsWith("SELECT paused, publish_enabled FROM control_settings")) return db.settings;
    throw new Error(`Unhandled D1 first: ${s}`);
  }
  async all() { return { results: [] }; }
}

test("Cloudflare Worker pairing, session revocation, pause and GitHub dispatch flow", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "social-upload-pro-worker-"));
  const outfile = path.join(temp, "index.js");
  const oldFetch = globalThis.fetch;
  try {
    const declaration = path.join(temp, "d1-types.d.ts");
    fs.writeFileSync(declaration, `interface D1PreparedStatement { bind(...values: any[]): D1PreparedStatement; first<T = any>(): Promise<T | null>; all<T = any>(): Promise<{results: T[]; success?: boolean; meta?: any}>; run<T = any>(): Promise<{success?: boolean; meta?: any}>; }\ninterface D1Database { prepare(query: string): D1PreparedStatement; }\n`);
    const localCompiler = path.resolve(root, "node_modules/.bin/tsc");
    const compiler = fs.existsSync(localCompiler) ? localCompiler : "tsc";
    const compile = spawnSync(compiler, [
      "--target", "ES2022", "--module", "commonjs", "--moduleResolution", "node",
      "--lib", "ES2022,DOM", "--skipLibCheck", "--outDir", temp,
      declaration, path.resolve(root, "cloudflare/src/index.ts")
    ], { encoding: "utf8" });
    assert.equal(compile.status, 0, `${compile.stdout}\n${compile.stderr}`);
    const require = createRequire(import.meta.url);
    const compiled = require(outfile);
    const worker = compiled.default;
    const db = new FakeD1();
    const env = {
      DB: db,
      AUTOMATION_API_KEY: "admin-test-key",
      GITHUB_TOKEN: "server-side-github-token",
      GITHUB_REPOSITORY: "owner/repo",
      GITHUB_REF: "main"
    };
    let dispatches = 0;
    globalThis.fetch = async (url) => {
      if (String(url).includes("/dispatches")) { dispatches++; return new Response(null, { status: 204 }); }
      if (String(url).includes("/runs?")) {
        return new Response(JSON.stringify({ workflow_runs: [{ id: 7, status: "queued", conclusion: null, html_url: "https://github.com/owner/repo/actions/runs/7" }] }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    };
    const call = (route, method = "GET", token = "", body = undefined) => worker.fetch(
      new Request(`https://worker.test${route}`, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {})
      }), env
    );

    let response = await call("/v1/pairing-codes", "POST", "admin-test-key", {});
    assert.equal(response.status, 200);
    const { code } = await response.json();
    assert.match(code, /^[A-F0-9]{20}$/);

    response = await call("/v1/auth/pair", "POST", "", { code, deviceName: "test phone" });
    assert.equal(response.status, 200);
    const { token } = await response.json();
    assert.ok(token.length > 30);

    response = await call("/v1/auth/pair", "POST", "", { code, deviceName: "second attempt" });
    assert.equal(response.status, 401, "pairing code must be single-use");

    response = await call("/v1/control/settings", "GET", token);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).publishEnabled, false, "live publishing must default off");

    response = await call("/v1/control/run", "POST", token, { runDate: "2026-12-03", dryRun: false, publishRequested: true });
    assert.equal(response.status, 403, "live publishing must be gated by Cloud settings");

    response = await call("/v1/control/settings", "POST", token, { paused: true, publishEnabled: true });
    assert.equal(response.status, 200);
    response = await call("/v1/control/run", "POST", token, { runDate: "2026-12-03", dryRun: true, publishRequested: false });
    assert.equal(response.status, 409, "paused automation must not run");

    response = await call("/v1/control/settings", "POST", token, { paused: false, publishEnabled: true });
    assert.equal(response.status, 200);
    response = await call("/v1/control/run", "POST", token, { runDate: "2026-12-03", dryRun: true, publishRequested: false });
    assert.equal(response.status, 202, "dry-run dispatch should be accepted");
    response = await call("/v1/control/run", "POST", token, { runDate: "2026-12-03", dryRun: false, publishRequested: true });
    assert.equal(response.status, 202, "explicit live dispatch should be accepted after enabling the Cloud switch");
    assert.equal(dispatches, 2);

    response = await call("/v1/control/status", "GET", token);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).runs[0].id, 7);

    response = await call("/v1/auth/revoke", "POST", token, {});
    assert.equal(response.status, 200);
    response = await call("/v1/control/settings", "GET", token);
    assert.equal(response.status, 401, "revoked session must no longer authorize requests");
  } finally {
    globalThis.fetch = oldFetch;
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
