#!/usr/bin/env python3
"""YouTube-only publisher for SOCIAL UPLOAD PRO V5.

Facebook publishing is intentionally disabled. Episodes are still recorded in
Cloudflare D1 with facebook_status='disabled' so the dashboard can distinguish
an intentionally disabled platform from a failed upload.
"""
import argparse
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

TIMEZONE = os.getenv("TIMEZONE", "Asia/Dhaka")
PUBLISH_TIMES = [
    x.strip()
    for x in os.getenv("PUBLISH_TIMES", "10:00,13:00,17:00,21:00").split(",")
    if x.strip()
]


def scheduled_at(run_date, clock):
    return datetime.fromisoformat(f"{run_date}T{clock}:00").replace(
        tzinfo=ZoneInfo(TIMEZONE)
    )


def iso_utc(dt):
    return (
        dt.astimezone(timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


def cloudflare_config():
    base = (os.getenv("CF_API_BASE") or "").rstrip("/")
    key = os.getenv("CF_AUTOMATION_KEY") or ""
    return base, key


def publishing_allowed(event_name, publish_requested, control_enabled, auto_enabled):
    """Require the Cloud kill switch for both scheduled and manual live publishing."""
    if not control_enabled:
        return False
    if event_name == "workflow_dispatch":
        return bool(publish_requested)
    return bool(auto_enabled)


def cloudflare_get(run_date):
    base, key = cloudflare_config()
    if not base or not key:
        raise RuntimeError(
            "Cloudflare D1 API is required for safe automatic publishing and duplicate protection."
        )
    response = requests.get(
        f"{base}/v1/episodes",
        params={"date": run_date},
        headers={"Authorization": f"Bearer {key}"},
        timeout=30,
    )
    response.raise_for_status()
    return {row["id"]: row for row in response.json()}


def cloudflare_upsert(episode, publish_dt, yt_status, yt_id):
    """Persist YouTube state; Facebook is deliberately marked disabled."""
    base, key = cloudflare_config()
    if not base or not key:
        raise RuntimeError("Cloudflare D1 API configuration is missing.")

    if yt_status in ("scheduled", "published"):
        overall_status = "scheduled"
    elif yt_status == "pending":
        overall_status = "rendered"
    else:
        overall_status = "partial"

    payload = {
        "id": episode["id"],
        "run_date": episode["runDate"],
        "sequence_no": episode["sequence"],
        "puzzle_id": episode.get("puzzleId", episode["id"]),
        "category": episode["category"],
        "title": episode["title"],
        "scheduled_at": publish_dt.isoformat(),
        "status": overall_status,
        "youtube_status": yt_status,
        "youtube_video_id": yt_id,
        "facebook_status": "disabled",
        "facebook_video_id": None,
        "payload_json": episode,
    }
    response = requests.post(
        f"{base}/v1/episodes",
        json=payload,
        headers={"Authorization": f"Bearer {key}"},
        timeout=30,
    )
    response.raise_for_status()


def get_youtube_token():
    required = ["YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise RuntimeError("Missing YouTube secrets: " + ", ".join(missing))

    response = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": os.environ["YT_CLIENT_ID"],
            "client_secret": os.environ["YT_CLIENT_SECRET"],
            "refresh_token": os.environ["YT_REFRESH_TOKEN"],
            "grant_type": "refresh_token",
        },
        timeout=30,
    )
    response.raise_for_status()
    return response.json()["access_token"]


def youtube_upload(video_path, episode, publish_dt, token):
    size = Path(video_path).stat().st_size
    metadata = {
        "snippet": {
            "title": episode["title"][:100],
            "description": episode["description"][:5000],
            "tags": episode.get("tags", [])[:30],
            "categoryId": "27",
        },
        "status": {
            "privacyStatus": "private",
            "publishAt": iso_utc(publish_dt),
            "selfDeclaredMadeForKids": False,
        },
    }

    init = requests.post(
        "https://www.googleapis.com/upload/youtube/v3/videos",
        params={"uploadType": "resumable", "part": "snippet,status"},
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Type": "video/mp4",
            "X-Upload-Content-Length": str(size),
        },
        json=metadata,
        timeout=60,
    )
    init.raise_for_status()
    upload_url = init.headers.get("Location")
    if not upload_url:
        raise RuntimeError("YouTube did not return a resumable upload URL")

    with open(video_path, "rb") as video_file:
        upload = requests.put(
            upload_url,
            headers={
                "Content-Type": "video/mp4",
                "Content-Length": str(size),
            },
            data=video_file,
            timeout=(30, 900),
        )
    upload.raise_for_status()
    video_id = upload.json().get("id")
    if not video_id:
        raise RuntimeError("YouTube upload response did not contain a video ID")
    return video_id


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--videos", required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    episodes = data["episodes"]
    if len(episodes) != 4:
        raise SystemExit("Publishing guard: expected exactly four episodes.")

    control_enabled = os.getenv("AUTOMATION_PUBLISH_ENABLED", "false").lower() == "true"
    event_name = os.getenv("EVENT_NAME", "schedule")
    manual_requested = os.getenv("PUBLISH_REQUESTED", "false").lower() == "true"
    auto_enabled = os.getenv("ENABLE_AUTO_PUBLISH", "false").lower() == "true"
    enabled = publishing_allowed(
        event_name, manual_requested, control_enabled, auto_enabled
    )
    dry_run = args.dry_run or not enabled

    existing = cloudflare_get(data["runDate"])

    if dry_run:
        for index, episode in enumerate(episodes):
            publish_dt = scheduled_at(
                data["runDate"], episode.get("publishTime", PUBLISH_TIMES[index])
            )
            video = Path(args.videos) / f'{episode["id"]}.mp4'
            if not video.exists():
                raise SystemExit(f"Missing video: {video}")

            row = existing.get(episode["id"], {})
            yt_status = row.get("youtube_status", "pending")
            yt_id = row.get("youtube_video_id")
            cloudflare_upsert(episode, publish_dt, yt_status, yt_id)
            print(
                f"DRY RUN {episode['id']}: {video.name} -> {iso_utc(publish_dt)} "
                "(YouTube only); saved status to D1; Facebook disabled"
            )
        return

    try:
        yt_token = get_youtube_token()
    except Exception as error:
        yt_token = None
        print(f"YouTube authorization unavailable: {error}", file=sys.stderr)

    failures = []
    for index, episode in enumerate(episodes):
        publish_dt = scheduled_at(
            data["runDate"], episode.get("publishTime", PUBLISH_TIMES[index])
        )
        video = Path(args.videos) / f'{episode["id"]}.mp4'
        if not video.exists():
            raise SystemExit(f"Missing video: {video}")

        # Never publish immediately if a scheduled slot has already passed or is too close.
        if publish_dt <= datetime.now(ZoneInfo(TIMEZONE)) + timedelta(minutes=10):
            print(f"SKIP missed/too-soon slot {episode['id']} at {publish_dt.isoformat()}")
            continue

        row = existing.get(episode["id"], {})
        yt_status = row.get("youtube_status", "pending")
        yt_id = row.get("youtube_video_id")

        if yt_status not in ("scheduled", "published"):
            try:
                if not yt_token:
                    raise RuntimeError("YouTube token is unavailable")
                yt_id = youtube_upload(video, episode, publish_dt, yt_token)
                yt_status = "scheduled"
                print(f"YouTube scheduled: {episode['id']} -> {yt_id}")
            except Exception as error:
                yt_status = "failed"
                failures.append(f"YouTube {episode['id']}: {error}")
                print(f"YouTube failed for {episode['id']}: {error}", file=sys.stderr)

        # Save the YouTube result before the next episode to prevent duplicate uploads on retry.
        cloudflare_upsert(episode, publish_dt, yt_status, yt_id)

    if failures:
        print(
            "One or more YouTube uploads failed; successful uploads were saved to D1 "
            "and will be skipped on retry.",
            file=sys.stderr,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
