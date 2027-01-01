# Pancake

Pancake turns a full volleyball game into short clips of one player. A parent logs the set and score during the match, pastes the video afterward, and reviews the clips on their phone.

The name is the one-hand floor dig. The app is private: each family sees only its own players, games, and clips. Footage of minors stays in private storage behind short-lived links. There is no public share page, no facial recognition, and no frames are sent to an outside AI service.

## What you can do

1. Sign up with your email, a password, and your first name. Pancake creates a family called "&lt;First name&gt;'s family". Rename it later in Profile. Invite a spouse or co-parent with **Invite family**. That opens the phone share sheet with a link like `/join/&lt;code&gt;`, and the link expires in 14 days. They sign up with email, password, and first name and land in your family. Email codes stay in the app but are off unless `AUTH_EMAIL_CODES_ENABLED=true`. Apple and Google sign-in are left as a hook in `web/src/lib/auth-providers.ts` and are not built yet.
2. Save a player: name, jersey, uniform color, position, and profile links.
3. Start a game before the video exists. The scoreboard is the score at the serve. Tap the skill (kill, block, dig, ace) and that play is saved at the current score. Then tap who won the point so the board moves for the next rally. If the gym wifi drops, plays stay on the phone and sync later.
4. After the game, paste a YouTube link or upload a file and tap **Make my clips**. Status moves through Submitted, Retrieving video, Preparing, Ready, or Failed with the real error.
5. The worker looks only in the set you logged. 22–17 matches a board that shows 22–17 or 17–22. If both orders are in that set, it uses the order you typed. The clip starts when that score first appears and ends about a second after the point. If that set never shows the score, the play says it could not find it yet. It does not borrow a score from another set.
6. Nudge the start and end, then approve or reject. Remove is on every request.
7. From an approved clip, render a 9:16 1080×1920 vertical. Raw review clips are normal fast cuts and are never upscaled. HD upscale runs only after approval, and only when `UPSCALE_ENABLED=true` and the family's plan is `plus`, `premium`, or `hd`. Download the 16:9 mp4, or a .mov when Google Drive will not preview mp4.
8. Pick which socials an approved video is for. Nothing posts until you tap Post. Passwords are never stored.

Automatic player tracking is not in v1. `worker/worker/suggested_plays.py` is an empty hook. The film room at [ishan0102/volleyball](https://github.com/ishan0102/volleyball) is MIT-licensed and is only a reference for that later work. No code from that repository is copied into Pancake.

## Chat with Pancake

Every signed-in screen has a Pancake bubble. A clip page also has **Get help**, which attaches that clip. Messages are stored per family in `support_threads` and `support_messages`. One family cannot read another's thread.

If `SUPPORT_WEBHOOK_URL` and `SUPPORT_WEBHOOK_SECRET` are set, each user message is POSTed as JSON. The header `X-Pancake-Signature` is the hex HMAC-SHA256 of the raw body, using `SUPPORT_WEBHOOK_SECRET`. Every delivery also sends `X-Pancake-Webhook-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`, signed from that same raw body. Pancake retries three times (immediately, then after 0.4s and 1.2s). If the URL is empty, the message is only stored.

The body looks like this:

```json
{
  "thread_id": "…",
  "message": { "id": "…", "body": "the end is cut off", "created_at": "…", "sender": "user" },
  "user": { "id": "…", "name": "Alex" },
  "context": {
    "game": { "id": "…", "teamName": "…", "opponent": "…", "gameDate": "…", "sourceUrl": "…", "status": "ready", "error": null },
    "play": { "id": "…", "setNumber": 1, "scoreFor": 12, "scoreAgainst": 12, "actionLabel": "kill", "wallClock": "…", "note": null },
    "clip": { "id": "…", "status": "ready", "stage": "raw", "startOffset": -5, "endOffset": 0, "startSec": 12, "endSec": 20, "error": null, "matchNote": null },
    "recentJobErrors": [{ "id": "…", "type": "render_clip", "error": "…", "createdAt": "…" }]
  }
}
```

Reply as Pancake with `Authorization: Bearer $SUPPORT_AGENT_TOKEN`:

```sh
curl -X POST "$MEDIA_BASE_URL/api/support/threads/THREAD_ID/reply" \
  -H "authorization: Bearer $SUPPORT_AGENT_TOKEN" \
  -H "content-type: application/json" \
  -d '{"body":"I nudged the end out by 5 seconds."}'
```

Read the thread and its expanded context:

```sh
curl "$MEDIA_BASE_URL/api/support/threads/THREAD_ID" \
  -H "authorization: Bearer $SUPPORT_AGENT_TOKEN"
```

Operator actions use the same token on `POST /api/support/actions`:

- `{"action":"rerun_clip","clipId":"…","startOffset":-10,"endOffset":5}` re-cuts that clip. Add `scoreFor`, `scoreAgainst`, or `setNumber` to search again.
- `{"action":"mark_not_found","clipId":"…"}` marks the play not found and cancels its queued jobs.
- `{"action":"requeue_game","gameId":"…"}` runs the game through processing again.

If nobody replies within 2 minutes, the thread gets: "Got it, Pancake is on it. You'll see a reply here."

## Layout

- `web/` — Next.js app. Deploy this to Railway.
- `worker/` — Python worker. Run this on a Linux machine at home. YouTube often blocks downloads from cloud data-center IPs, so the worker pulls jobs over HTTPS with `WORKER_TOKEN` and uploads results. It does not open the database.
- `web/prisma/` — Postgres schema and migrations.
- Jobs live in the `Job` table. The web app enqueues them. The worker claims them.

## Local setup

You need Node 22, Python 3.11+, ffmpeg, and Postgres.

```sh
cp .env.example web/.env
# put real random values in SESSION_SECRET, MEDIA_SIGNING_SECRET, and WORKER_TOKEN

docker compose up -d postgres
# or create the database yourself:
#   createuser pancake && createdb -O pancake pancake

cd web
npm install
npx prisma migrate deploy
npm run dev
```

In another shell, from the repo root:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r worker/requirements.txt
# ffmpeg must be on PATH
PYTHONPATH=worker python -m worker
```

The worker reads `web/.env`. Open http://localhost:3000.

Optional HD upscale, on the worker machine only:

```sh
pip install -r worker/requirements-upscale.txt
python worker/setup_models.py
```

That downloads `realesr-general-x4v3.pth` into `models/`. The file is gitignored. On a CPU, one short clip often takes 15–20 minutes. The job reports progress and can be cancelled.

### Tests

Unit tests use a drawn scoreboard, not real game film.

```sh
PYTHONPATH=worker python -m pytest tests -q
cd web && npx tsx --test src/lib/play-merge.test.ts src/lib/nudge.test.ts src/lib/support.test.ts src/lib/job-health.test.ts src/lib/batch-share.test.ts
```

With the app and Postgres running:

```sh
python scripts/e2e.py
```

That signs up, logs three plays, uploads a synthetic 1080p video, drains the worker, checks an exact score and a closest-score suggestion, nudges, approves, renders a vertical, and checks that a second family cannot read the game.

## Deploy the web app on Railway

1. Create a Railway project and add Postgres. Copy `DATABASE_URL`.
2. Create an empty bucket on Cloudflare R2 or a Railway bucket. Create an access key that can read and write that bucket only.
3. Deploy the `web/` directory with `web/Dockerfile`. Set the service root to `web`.
4. Set variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Railway Postgres URL |
| `SESSION_SECRET` | Long random string for login cookies and for hashing email codes |
| `AUTH_EMAIL_CODES_ENABLED` | `true` only after a Resend domain is verified. Default off; sign-in is email and password |
| `RESEND_API_KEY` | Resend key for 6-digit login codes, used only when email codes are on |
| `EMAIL_FROM` | From address Resend is allowed to send as |
| `MEDIA_SIGNING_SECRET` | Long random string for playback links |
| `MEDIA_BASE_URL` | Public https URL of the web app, no trailing slash |
| `MEDIA_URL_TTL` | Seconds a playback link lasts. `1200` is a good start |
| `WORKER_TOKEN` | Long random string. The same value goes on the worker machine |
| `UPSCALE_ENABLED` | `true` only when HD upscale should run. Also requires family plan `plus`, `premium`, or `hd`, and an approved clip |
| `SUPPORT_WEBHOOK_URL` | Where user help messages are POSTed. Empty means store only |
| `SUPPORT_WEBHOOK_SECRET` | HMAC secret for `X-Pancake-Signature` |
| `SUPPORT_AGENT_TOKEN` | Bearer token for Pancake's replies and operator actions |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | R2: `https://<accountid>.r2.cloudflarestorage.com` |
| `S3_BUCKET` | Bucket name |
| `S3_REGION` | `auto` for R2 |
| `S3_ACCESS_KEY_ID` | Bucket key |
| `S3_SECRET_ACCESS_KEY` | Bucket secret |
| `S3_FORCE_PATH_STYLE` | `true` |
| `SOCIAL_*_ENABLED` | Leave `false` until the section below is done |

Generate secrets with `openssl rand -base64 32`.

The container runs `prisma migrate deploy` before `npm start`. Do not put the YouTube downloader or ffmpeg work on this service.

## Run the worker on a Linux box

Install ffmpeg, Python 3.11+, and git. Clone the repo, create the venv, install `worker/requirements.txt`, and optionally the upscale weights.

`/etc/pancake.env` (not in git):

```
WORKER_API_BASE=https://your-app.up.railway.app
WORKER_TOKEN=the-same-token-as-on-railway
WORKER_ID=home-linux
REALESRGAN_MODEL=/opt/pancake/models/realesr-general-x4v3.pth
```

The worker does not need database or bucket keys. The web app hands it signed upload and download URLs.

```
[Service]
WorkingDirectory=/opt/pancake
EnvironmentFile=/etc/pancake.env
ExecStart=/opt/pancake/.venv/bin/python -m worker
Environment=PYTHONPATH=/opt/pancake/worker
Restart=always
```

`PYTHONPATH` must point at the `worker/` directory so `python -m worker` finds the package. Leave the process running. It polls every few seconds. A job with no heartbeat for 10 minutes is queued again.

YouTube downloads use yt-dlp on this machine. If a download fails, the game shows **Failed** and the yt-dlp error. Upload the file from the phone instead. A game is stored once; attaching the same YouTube id again in the same family is rejected.

The full YouTube video is never stored on the server. The worker keeps it at `PANCAKE_CACHE/<gameId>/original.mp4` (default `/workspace/volleyball-agent/pancake-cache`). Claim and bundle responses include `sourceUrl` and `sourceType` next to the existing `videoUrl`, which is only set when a legacy server file still exists. Preview frames and clip cuts still upload. **Done with this game** sets the game to finished and queues `release_game`, which deletes that cache folder. Adding a play after **Reopen this game** downloads from `sourceUrl` again. File uploads still land on the server, because there is no link to fetch them from later.

Restart the worker after this deploy so it picks up `release_game`, preview frames, and the local cache. On the box the process is `/workspace/volleyball-agent/run-pancake-worker.sh`, not systemd. Stop that script, pull, then start it again. Let any job it has already claimed finish first. The server leaves `original.mp4` in place while a game still has a queued or running ingest, scoreboard, clip, or preview job.

## Scoreboard

Streams put the scoreboard in different places. After the video is in, Pancake tries to find a dark digit strip. The preview is chosen from frames between 20% and 60% of the video, whichever looks most like a scoreboard, and a few of those frames are kept so you can tap Earlier or Later. If it is confident, it reads the board and makes the clips. If not, the game stays on Preparing and asks you to drag a box around the scoreboard, pull a corner to resize it, and say whether your team is on the left or the right. You can open **Adjust the scoreboard box** later and it will re-read.

On the first real game this was built against, the board was about 420×70 at x=750, y=935 in 1080p, with the home score on the left. That rectangle is the detector's prior, not a requirement.

If the board cannot be read, mark one logged play by scrubbing to the contact. Other plays are placed from the time between your taps. A constant delay between the play and the tap cancels out, because only the gaps are used.

## Social posting

Profile links on the player are just URLs. Connecting an account is separate, and it is OAuth only. There is no password field.

In v1 every provider is behind a flag and defaults off. The data model stores a per-clip "post to" selection. Tapping Post calls `web/src/lib/posting.ts`. While a flag is off, Post does not upload anywhere. It explains what is missing and the clip page offers Download and the phone share sheet (`navigator.share` with the video file, when the browser allows it).

| Flag | To turn it on |
| --- | --- |
| `SOCIAL_YOUTUBE_ENABLED` | Google Cloud OAuth client with the YouTube Data API and the `youtube.upload` scope. Set `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI` (the app's `/api/social/youtube/callback`). Uploads are private. Google may require app verification before other people can connect. |
| `SOCIAL_INSTAGRAM_ENABLED` | A Meta app, an Instagram Creator or Business account linked to a Facebook Page, and App Review for `instagram_content_publish`. The interface is stubbed until that review exists. |
| `SOCIAL_TIKTOK_ENABLED` | TikTok Content Posting API, plus their app audit. Stubbed. |
| `SOCIAL_FACEBOOK_ENABLED` | Meta app with `pages_manage_posts` and App Review. Stubbed. |
| `SOCIAL_X_ENABLED` | OAuth 2.0 with `tweet.write` and paid media upload. Stubbed. |

OAuth tokens, when a provider is actually connected, are stored on `SocialAccount`. They are not passwords. Do not log them.

## Hosting cost

A small family rollout is mostly the Railway web service and Postgres. A rough monthly range in 2026 prices:

- Railway web + a small Postgres: about **$15–25**. Usage billing varies with how often the app is awake. The worker is not part of this bill.
- Cloudflare R2: storage is about **$0.015 per GB-month** after the free tier, and egress to the internet is free. A few 1080p games (often 1–4 GB each) are usually **under a few dollars**.
- The home worker: **$0** of hosting. HD upscale spends electricity on that machine, not a GPU cloud.
- YouTube, Instagram, TikTok, Facebook, and X API access: **$0** until you enable a provider. Some of those platforms charge for API access or require a business account. Leave the flags off and that cost stays zero.

So about **$20–30 a month** all-in for a family, if the worker stays on a computer you already have.

## Privacy

- Every app page requires a login. Media URLs are signed and expire.
- Storage keys are private. `STORAGE_DRIVER=local` is for development only.
- `.gitignore` ignores videos, images from games, `.env`, and model weights. Do not commit film.
- Scoreboard OCR uses RapidOCR on the worker. Vertical upscale uses a local PyTorch weight. Neither calls a hosted vision API.
