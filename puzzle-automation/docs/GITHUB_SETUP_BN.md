# GitHub Setup — বাংলায়

## ১. Repository তৈরি

1. GitHub-এ নতুন repository তৈরি করুন।
2. Repository **Private** রাখুন।
3. ZIP extract করে ভিতরের সব file/folder repository root-এ upload করুন।
4. `.github/workflows/` folder এবং দুইটি YAML file আছে কি না দেখুন।

## ২. Actions Secrets

Repository → Settings → Secrets and variables → Actions → New repository secret.

এই নামগুলো ব্যবহার করুন:

| Secret name | Value |
|---|---|
| `YT_CLIENT_ID` | Google OAuth Client ID |
| `YT_CLIENT_SECRET` | Google OAuth Client Secret |
| `YT_REFRESH_TOKEN` | YouTube OAuth Refresh Token |
| `META_PAGE_ID` | Facebook Page ID |
| `META_PAGE_ACCESS_TOKEN` | Page Access Token |
| `CF_API_BASE` | Deployed Worker URL, যেমন `https://...workers.dev` |
| `CF_AUTOMATION_KEY` | নিজের তৈরি দীর্ঘ random secret |

## ৩. Repository Variables (Secrets নয়)

Settings → Secrets and variables → Actions → Variables:

| Variable | Value |
|---|---|
| `ENABLE_AUTO_PUBLISH` | প্রথমে `false` |
| `YT_PRIVACY_STATUS` | `private` |
| `META_GRAPH_VERSION` | `v27.0` |
| `TIMEZONE` | `Asia/Dhaka` |

`YT_PRIVACY_STATUS=private` রাখুন; scheduled publish-এর জন্য API `publishAt` private ভিডিওতে সেট করা হয়।

## ৪. প্রথম পরীক্ষা

1. Actions tab খুলুন।
2. `Daily Puzzle Build & Publish` workflow নির্বাচন করুন।
3. Run workflow চাপুন।
4. `dry_run=true` রাখুন।
5. Logs এবং `puzzle-videos-preview` artifact পরীক্ষা করুন।
6. সব ঠিক থাকলে প্রথমে YouTube ও Facebook-এর জন্য আলাদা manual test account/page-এ পরীক্ষা করুন।
7. পরে `ENABLE_AUTO_PUBLISH=true` করুন।

## ৫. দৈনিক Schedule

Workflow cron `30 18 * * *` — অর্থাৎ বাংলাদেশ সময় পরের দিনের রাত ১২:৩০। GitHub schedule best-effort; exact minute guarantee নেই। Workflow default branch-এ থাকতে হবে।

## ৬. Free usage

GitHub Free private repositories-এ বর্তমানে 2,000 Actions minutes/month অন্তর্ভুক্ত। প্রতিদিনের renderer, dependency install, encoding এবং upload মিলিয়ে কত মিনিট লাগে তা Actions usage page-এ দেখুন। সীমা অতিক্রম করলে অতিরিক্ত usage-এর জন্য charge হতে পারে। Free usage শেষ হলে workflow থেমে যেতে পারে; billing limit সেট করুন।
