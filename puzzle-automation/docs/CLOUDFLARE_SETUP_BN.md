# Cloudflare D1 + Worker Setup

Cloudflare Worker শুধু API/status/database কাজ করবে। Video rendering এখানে হবে না।

## ১. প্রয়োজন

- Cloudflare Free account
- Node.js 22
- Wrangler CLI

```bash
npm install -g wrangler
wrangler login
```

## ২. D1 database তৈরি

Project root থেকে:

```bash
wrangler d1 create puzzle-automation
```

Output-এ পাওয়া database ID `cloudflare/wrangler.toml`-এর `database_id` জায়গায় বসান।

## ৩. Schema প্রয়োগ

```bash
wrangler d1 execute puzzle-automation --remote --file=cloudflare/schema.sql --config cloudflare/wrangler.toml
```

## ৪. API key তৈরি

নিজের computer/Termux-এ একটি long random string তৈরি করুন। এটি GitHub-এও `CF_AUTOMATION_KEY` নামে Secret হবে।

```bash
wrangler secret put AUTOMATION_API_KEY --config cloudflare/wrangler.toml
```

Prompt-এ একই random value দিন।

## ৫. Deploy

```bash
wrangler deploy --config cloudflare/wrangler.toml
```

Worker URL কপি করে GitHub Secret `CF_API_BASE`-এ দিন। URL-এর শেষে slash দেবেন না।

## ৬. Health check

```bash
curl https://YOUR-WORKER.workers.dev/health
```

Expected response:

```json
{"ok":true,"service":"puzzle-automation-api"}
```

## ৭. API endpoints

- `GET /health` — public health check
- `GET /v1/episodes?date=YYYY-MM-DD` — episode history
- `POST /v1/episodes` — episode status upsert
- `POST /v1/puzzles/reserve` — unused puzzle fingerprints reserve
- `GET /v1/summary?date=YYYY-MM-DD` — daily summary

Authenticated routes require:

`Authorization: Bearer YOUR_AUTOMATION_API_KEY`

## ৮. Free-tier সতর্কতা

Worker-এ heavy rendering বা FFmpeg চালাবেন না। Free plan CPU limit ছোট। D1 শুধু status ও fingerprints রাখবে। Cloudflare usage dashboard পর্যবেক্ষণ করুন।
