# SOCIAL UPLOAD PRO v5 — GitHub সেটআপ (একটি ZIP Upload)

## A. নতুন Private Repository তৈরি
1. GitHub-এ `SOCIAL_UPLOAD_PRO_V5` নামে নতুন **Private** repository তৈরি করুন। README, .gitignore বা License যোগ করবেন না; repository একদম empty রাখুন।
2. এই সম্পূর্ণ `SOCIAL_UPLOAD_PRO_v5_CLEAN_START.zip` ফাইলটি repository root-এ একটিমাত্র ফাইল হিসেবে upload করুন। এখনই ZIP extract করবেন না।

## B. একবারের Import Workflow তৈরি
GitHub → Add file → Create new file নির্বাচন করুন এবং file path দিন:

`.github/workflows/import-v5-source.yml`

এই ফাইলের জন্য আলাদা Import YAML ChatGPT-র নির্দেশনায় দেওয়া আছে। সেটি সম্পূর্ণ paste করে Commit changes করুন। ZIP-এর ভেতরের workflows এই প্রথম Import Workflow-এর আগে GitHub Actions-এ দেখা যাবে না।

## C. Import Token Secret
Fine-grained Personal Access Token তৈরি করুন:
- Resource owner: আপনার GitHub account
- Repository access: Only select repositories → `SOCIAL_UPLOAD_PRO_V5`
- Repository permissions: `Contents: Read and write`, `Workflows: Read and write`
- Metadata: Read-only (required)

Token তৈরি করে GitHub repository → Settings → Secrets and variables → Actions → New repository secret-এ:
- Name: `V5_IMPORT_TOKEN`
- Secret: token-এর সম্পূর্ণ value

Token ChatGPT-কে পাঠাবেন না।

## D. ZIP Import
1. Repository → Actions খুলুন।
2. `Import SOCIAL UPLOAD PRO v5 source ZIP` workflow নির্বাচন করুন।
3. Run workflow চাপুন।
4. সফল হলে ZIP Extract হয়ে Android source, puzzle automation এবং তিনটি workflow Repository-তে commit হবে। ZIP ফাইলটি import-এর পর repository থেকে সরিয়ে দেওয়া হবে।

## E. প্রথম APK ও নতুন Signing Key
1. Actions-এ `01 - Bootstrap SOCIAL UPLOAD PRO v5 signing (run once)` চালান।
2. সফল হলে `SOCIAL-UPLOAD-PRO-v5-BOOTSTRAP-APK` এবং `SOCIAL-UPLOAD-PRO-v5-KEY-BACKUP-PRIVATE`—দুটি Artifact download করুন।
3. Keystore ফাইলটি নিরাপদে অফলাইনে রাখুন। এই backup হারাবেন না।
4. Future update-এর জন্য নতুন Secret `SOCIAL_UPLOAD_PRO_V5_KEYSTORE_B64` তৈরি করতে হবে।
5. Bootstrap workflow দ্বিতীয়বার চালাবেন না। পরবর্তী Build-এর জন্য `02 - Build SOCIAL UPLOAD PRO v5 (persistent signing)` ব্যবহার করুন।

## F. Account Connection ও Cloudflare
- নতুন package ID: `com.socialupload.pro.v5`; পুরোনো v3 অ্যাপ পাশাপাশি থাকবে।
- YouTube-এর জন্য নতুন Android OAuth Client-এ package ID ও প্রথম APK Artifact-এর SHA-1 যুক্ত করতে হবে।
- Facebook-এ Facebook password নয়; অনুমোদিত Page Access Token ব্যবহার করতে হবে।
- Cloudflare Android APK build-এর জন্য প্রয়োজন নেই। Puzzle automation ও cloud publishing চালুর আগে Worker/D1 setup করতে হবে।
- `ENABLE_AUTO_PUBLISH` false রাখুন; dry-run ও private test শেষ না হওয়া পর্যন্ত live publishing চালু করবেন না।

## Security
Keystore, Base64 value, OAuth secrets, Page Access Token বা import token কখনো source code, ZIP বা public repository-তে commit করবেন না। Repository Private রাখুন।
