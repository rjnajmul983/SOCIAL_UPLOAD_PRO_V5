export interface Env {
  DB: D1Database;
  AUTOMATION_API_KEY: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPOSITORY?: string;
  GITHUB_REF?: string;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json; charset=utf-8"
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

function isoNow(): string { return new Date().toISOString(); }
function bearer(request: Request): string {
  const header = request.headers.get("Authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}
function equalSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
function adminAuthorized(request: Request, env: Env): boolean {
  return Boolean(env.AUTOMATION_API_KEY) && equalSecret(bearer(request), env.AUTOMATION_API_KEY);
}
async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(bytes = 10): string {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  return [...raw].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function randomToken(bytes = 32): string {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = "";
  for (const b of raw) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function sessionAuthorized(request: Request, env: Env): Promise<boolean> {
  if (adminAuthorized(request, env)) return true;
  const token = bearer(request);
  if (!token) return false;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT token_hash FROM device_sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?"
  ).bind(tokenHash, isoNow()).first();
  return Boolean(row);
}
async function ensureControlRow(env: Env): Promise<void> {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO control_settings (id, paused, publish_enabled) VALUES (1, 0, 0)"
  ).run();
}
async function controlSettings(env: Env): Promise<{ paused: boolean; publishEnabled: boolean }> {
  await ensureControlRow(env);
  const row: any = await env.DB.prepare(
    "SELECT paused, publish_enabled FROM control_settings WHERE id = 1"
  ).first();
  return { paused: Number(row?.paused || 0) === 1, publishEnabled: Number(row?.publish_enabled || 0) === 1 };
}
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function githubRequest(env: Env, path: string, method = "GET", body?: unknown): Promise<any> {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) {
    throw new Error("github_dispatch_not_configured");
  }
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.GITHUB_REPOSITORY)) {
    throw new Error("github_repository_invalid");
  }
  const response = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "social-upload-pro-puzzle-worker",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`github_api_${response.status}:${raw.slice(0, 300)}`);
  }
  return raw ? JSON.parse(raw) : { accepted: true };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "puzzle-automation-api", version: "v4" });
    }

    // A permanent automation key is used only by trusted CI/admin tooling, never by the APK.
    if (url.pathname === "/v1/pairing-codes" && request.method === "POST") {
      if (!adminAuthorized(request, env)) return json({ error: "unauthorized" }, 401);
      const now = isoNow();
      await env.DB.prepare("DELETE FROM device_pairing_codes WHERE expires_at <= ? OR consumed_at IS NOT NULL").bind(now).run();
      await env.DB.prepare("DELETE FROM device_sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL").bind(now).run();
      const code = randomHex(10);
      const codeHash = await sha256(code);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await env.DB.prepare(
        "INSERT INTO device_pairing_codes (code_hash, expires_at, consumed_at) VALUES (?, ?, NULL)"
      ).bind(codeHash, expiresAt).run();
      return json({ code, expiresAt, expiresInSeconds: 600 });
    }

    if (url.pathname === "/v1/auth/pair" && request.method === "POST") {
      const body = await request.json().catch(() => null) as any;
      const code = String(body?.code || "").trim().toUpperCase();
      const deviceName = String(body?.deviceName || "Android device").slice(0, 80);
      if (!/^[A-F0-9]{20}$/.test(code)) return json({ error: "invalid_pairing_code" }, 400);
      const codeHash = await sha256(code);
      const now = isoNow();
      const record = await env.DB.prepare(
        "SELECT code_hash FROM device_pairing_codes WHERE code_hash = ? AND consumed_at IS NULL AND expires_at > ?"
      ).bind(codeHash, now).first();
      if (!record) return json({ error: "pairing_code_expired_or_used" }, 401);
      const consumed: any = await env.DB.prepare(
        "UPDATE device_pairing_codes SET consumed_at = ? WHERE code_hash = ? AND consumed_at IS NULL AND expires_at > ?"
      ).bind(now, codeHash, now).run();
      if (Number(consumed.meta?.changes || 0) !== 1) return json({ error: "pairing_code_already_used" }, 409);
      const token = randomToken(32);
      const tokenHash = await sha256(token);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      await env.DB.prepare(
        "INSERT INTO device_sessions (token_hash, device_name, expires_at) VALUES (?, ?, ?)"
      ).bind(tokenHash, deviceName, expiresAt).run();
      return json({ token, expiresAt, tokenType: "Bearer" });
    }

    if (url.pathname === "/v1/auth/revoke" && request.method === "POST") {
      const token = bearer(request);
      if (!token || adminAuthorized(request, env)) return json({ error: "session_required" }, 400);
      await env.DB.prepare(
        "UPDATE device_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL"
      ).bind(isoNow(), await sha256(token)).run();
      return json({ ok: true });
    }

    if (!await sessionAuthorized(request, env)) return json({ error: "unauthorized" }, 401);

    if (url.pathname === "/v1/control/settings" && request.method === "GET") {
      const settings = await controlSettings(env);
      return json({ ...settings, dailyEpisodes: 4, timezone: "Asia/Dhaka", publishTimes: ["10:00", "13:00", "17:00", "21:00"] });
    }

    if (url.pathname === "/v1/control/settings" && request.method === "POST") {
      const body = await request.json().catch(() => null) as any;
      if (typeof body?.paused !== "boolean" || typeof body?.publishEnabled !== "boolean") {
        return json({ error: "paused_and_publishEnabled_boolean_required" }, 400);
      }
      await ensureControlRow(env);
      await env.DB.prepare(
        "UPDATE control_settings SET paused = ?, publish_enabled = ?, updated_at = ? WHERE id = 1"
      ).bind(body.paused ? 1 : 0, body.publishEnabled ? 1 : 0, isoNow()).run();
      return json(await controlSettings(env));
    }

    if (url.pathname === "/v1/control/run" && request.method === "POST") {
      const body = await request.json().catch(() => null) as any;
      const runDate = body?.runDate || new Date().toISOString().slice(0, 10);
      if (!validDate(runDate)) return json({ error: "runDate_must_be_YYYY_MM_DD" }, 400);
      const dryRun = body?.dryRun !== false;
      const publishRequested = body?.publishRequested === true;
      const settings = await controlSettings(env);
      if (settings.paused) return json({ error: "automation_paused_resume_before_running" }, 409);
      if (publishRequested && !settings.publishEnabled) return json({ error: "live_publishing_disabled_in_cloud_settings" }, 403);
      if (publishRequested && dryRun) return json({ error: "publish_requested_cannot_be_dry_run" }, 400);
      try {
        await githubRequest(env, "/actions/workflows/daily-puzzle.yml/dispatches", "POST", {
          ref: env.GITHUB_REF || "main",
          inputs: {
            dry_run: dryRun ? "true" : "false",
            run_date: runDate,
            publish_requested: publishRequested ? "true" : "false"
          }
        });
        return json({ ok: true, accepted: true, runDate, dryRun, publishRequested, message: "GitHub Actions workflow dispatch accepted." }, 202);
      } catch (error) {
        const message = error instanceof Error ? error.message : "github_dispatch_failed";
        return json({ error: message }, message.includes("not_configured") ? 503 : 502);
      }
    }

    if (url.pathname === "/v1/control/status" && request.method === "GET") {
      try {
        const result = await githubRequest(env, "/actions/workflows/daily-puzzle.yml/runs?per_page=5");
        const runs = (result.workflow_runs || []).map((run: any) => ({
          id: run.id,
          name: run.name,
          status: run.status,
          conclusion: run.conclusion,
          created_at: run.created_at,
          html_url: run.html_url,
          event: run.event
        }));
        return json({ runs });
      } catch (error) {
        const message = error instanceof Error ? error.message : "github_status_unavailable";
        return json({ error: message }, message.includes("not_configured") ? 503 : 502);
      }
    }

    // The CI automation key is required for write operations used by the render/publish pipeline.
    if (url.pathname === "/v1/puzzles/reserve" && request.method === "POST") {
      if (!adminAuthorized(request, env)) return json({ error: "admin_key_required" }, 403);
      const body = await request.json().catch(() => null) as any;
      if (!validDate(body?.runDate) || !Array.isArray(body?.candidates)) return json({ error: "invalid_payload" }, 400);
      const count = Math.min(Math.max(Number(body.count) || 4, 1), 4);
      const reservationVersion = String(body.reservationVersion || "v1").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 32) || "v1";
      const reservationKey = `${body.runDate}#${reservationVersion}`;
      const prior = await env.DB.prepare(
        "SELECT puzzle_json FROM daily_reservations WHERE run_date = ? ORDER BY sequence_no"
      ).bind(reservationKey).all();
      const selected: Array<Record<string, any>> = (prior.results || []).map((row: any) => JSON.parse(String(row.puzzle_json)));
      if (selected.length >= count) return json({ runDate: body.runDate, episodes: selected.slice(0, count), reusedReservation: true });
      const categories = new Set(selected.map((p) => String(p.category)));
      for (const candidate of body.candidates) {
        if (selected.length >= count) break;
        if (!candidate.id || !candidate.fingerprint || !candidate.category || !candidate.prompt) continue;
        if (categories.has(String(candidate.category))) continue;
        const exists = await env.DB.prepare("SELECT fingerprint FROM used_puzzles WHERE fingerprint = ?").bind(candidate.fingerprint).first();
        if (exists) continue;
        const nextSequence = selected.length + 1;
        try {
          await env.DB.prepare("INSERT INTO used_puzzles (fingerprint, puzzle_id, category, prompt, used_on) VALUES (?, ?, ?, ?, ?)")
            .bind(candidate.fingerprint, candidate.id, candidate.category, candidate.prompt, body.runDate).run();
          await env.DB.prepare("INSERT INTO daily_reservations (run_date, sequence_no, fingerprint, puzzle_json) VALUES (?, ?, ?, ?)")
            .bind(reservationKey, nextSequence, candidate.fingerprint, JSON.stringify(candidate)).run();
          selected.push(candidate); categories.add(String(candidate.category));
        } catch { /* another concurrent workflow may have reserved this candidate */ }
      }
      if (selected.length < count) return json({ error: "not_enough_unique_candidates", selected: selected.length, required: count }, 409);
      return json({ runDate: body.runDate, episodes: selected, reusedReservation: false });
    }

    if (url.pathname === "/v1/episodes" && request.method === "GET") {
      const date = url.searchParams.get("date");
      const result = date
        ? await env.DB.prepare("SELECT * FROM episodes WHERE run_date = ? ORDER BY sequence_no").bind(date).all()
        : await env.DB.prepare("SELECT * FROM episodes ORDER BY created_at DESC LIMIT 50").all();
      return json(result.results || []);
    }

    if (url.pathname === "/v1/episodes" && request.method === "POST") {
      if (!adminAuthorized(request, env)) return json({ error: "admin_key_required" }, 403);
      const body = await request.json().catch(() => null) as any;
      const required = ["id", "run_date", "sequence_no", "puzzle_id", "category", "title", "scheduled_at", "payload_json"];
      for (const key of required) if (body?.[key] === undefined || body[key] === null) return json({ error: `missing_${key}` }, 400);
      await env.DB.prepare(`
        INSERT INTO episodes
        (id, run_date, sequence_no, puzzle_id, category, title, scheduled_at, status,
         youtube_status, youtube_video_id, facebook_status, facebook_video_id, payload_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          status=excluded.status,
          youtube_status=excluded.youtube_status,
          youtube_video_id=COALESCE(excluded.youtube_video_id, episodes.youtube_video_id),
          facebook_status=excluded.facebook_status,
          facebook_video_id=COALESCE(excluded.facebook_video_id, episodes.facebook_video_id),
          payload_json=excluded.payload_json,
          updated_at=excluded.updated_at
      `).bind(
        body.id, body.run_date, body.sequence_no, body.puzzle_id, body.category, body.title,
        body.scheduled_at, body.status || "generated", body.youtube_status || "pending",
        body.youtube_video_id || null, body.facebook_status || "pending", body.facebook_video_id || null,
        typeof body.payload_json === "string" ? body.payload_json : JSON.stringify(body.payload_json), isoNow()
      ).run();
      return json({ ok: true, id: body.id });
    }

    if (url.pathname === "/v1/summary" && request.method === "GET") {
      const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
      if (!validDate(date)) return json({ error: "invalid_date" }, 400);
      const result: any = await env.DB.prepare(`
        SELECT COUNT(*) AS episodes,
          SUM(CASE WHEN youtube_status IN ('scheduled','published') THEN 1 ELSE 0 END) AS youtube_done,
          SUM(CASE WHEN facebook_status IN ('scheduled','published') THEN 1 ELSE 0 END) AS facebook_done
        FROM episodes WHERE run_date = ?
      `).bind(date).first();
      return json({ date, episodes: Number(result?.episodes || 0), youtube_done: Number(result?.youtube_done || 0), facebook_done: Number(result?.facebook_done || 0) });
    }

    return json({ error: "not_found" }, 404);
  }
};
