#!/usr/bin/env python3
import argparse, json, os, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import requests

TIMEZONE = os.getenv("TIMEZONE", "Asia/Dhaka")
PUBLISH_TIMES = [x.strip() for x in os.getenv("PUBLISH_TIMES","10:00,13:00,17:00,21:00").split(",") if x.strip()]
GRAPH_VERSION = os.getenv("META_GRAPH_VERSION","v27.0")

def scheduled_at(run_date, clock):
    return datetime.fromisoformat(f"{run_date}T{clock}:00").replace(tzinfo=ZoneInfo(TIMEZONE))

def iso_utc(dt):
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00","Z")

def cloudflare_config():
    base=(os.getenv("CF_API_BASE") or "").rstrip("/")
    key=os.getenv("CF_AUTOMATION_KEY") or ""
    return base,key

def publishing_allowed(event_name, publish_requested, control_enabled, auto_enabled):
    """Require the Cloud kill switch for both scheduled and manual live publishing."""
    if not control_enabled:
        return False
    if event_name == "workflow_dispatch":
        return bool(publish_requested)
    return bool(auto_enabled)

def cloudflare_get(run_date):
    base,key=cloudflare_config()
    if not base or not key:
        raise RuntimeError("Cloudflare D1 API is required for safe automatic publishing and duplicate protection.")
    r=requests.get(f"{base}/v1/episodes",params={"date":run_date},
        headers={"Authorization":f"Bearer {key}"},timeout=30)
    r.raise_for_status()
    return {row["id"]:row for row in r.json()}

def cloudflare_upsert(episode, publish_dt, yt_status, yt_id, fb_status, fb_id):
    base,key=cloudflare_config()
    payload={
        "id":episode["id"],"run_date":episode["runDate"],
        "sequence_no":episode["sequence"],"puzzle_id":episode.get("puzzleId",episode["id"]),
        "category":episode["category"],"title":episode["title"],
        "scheduled_at":publish_dt.isoformat(),
        "status":("scheduled" if yt_status in ("scheduled", "published") and fb_status in ("scheduled", "published")
                  else "rendered" if yt_status == "pending" and fb_status == "pending" else "partial"),
        "youtube_status":yt_status,"youtube_video_id":yt_id,
        "facebook_status":fb_status,"facebook_video_id":fb_id,
        "payload_json":episode
    }
    r=requests.post(f"{base}/v1/episodes",json=payload,
        headers={"Authorization":f"Bearer {key}"},timeout=30)
    r.raise_for_status()

def get_youtube_token():
    required=["YT_CLIENT_ID","YT_CLIENT_SECRET","YT_REFRESH_TOKEN"]
    missing=[k for k in required if not os.getenv(k)]
    if missing: raise RuntimeError("Missing YouTube secrets: "+", ".join(missing))
    r=requests.post("https://oauth2.googleapis.com/token",data={
        "client_id":os.environ["YT_CLIENT_ID"],
        "client_secret":os.environ["YT_CLIENT_SECRET"],
        "refresh_token":os.environ["YT_REFRESH_TOKEN"],
        "grant_type":"refresh_token"
    },timeout=30)
    r.raise_for_status()
    return r.json()["access_token"]

def youtube_upload(video_path,episode,publish_dt,token):
    size=Path(video_path).stat().st_size
    metadata={
        "snippet":{
            "title":episode["title"][:100],
            "description":episode["description"][:5000],
            "tags":episode.get("tags",[])[:30],
            "categoryId":"27"
        },
        "status":{
            "privacyStatus":"private",
            "publishAt":iso_utc(publish_dt),
            "selfDeclaredMadeForKids":False
        }
    }
    init=requests.post(
        "https://www.googleapis.com/upload/youtube/v3/videos",
        params={"uploadType":"resumable","part":"snippet,status"},
        headers={
            "Authorization":f"Bearer {token}",
            "Content-Type":"application/json; charset=UTF-8",
            "X-Upload-Content-Type":"video/mp4",
            "X-Upload-Content-Length":str(size)
        },json=metadata,timeout=60)
    init.raise_for_status()
    upload_url=init.headers.get("Location")
    if not upload_url: raise RuntimeError("YouTube did not return a resumable upload URL")
    with open(video_path,"rb") as f:
        upload=requests.put(upload_url,
            headers={"Content-Type":"video/mp4","Content-Length":str(size)},
            data=f,timeout=(30,900))
    upload.raise_for_status()
    return upload.json().get("id")

def facebook_upload(video_path,episode,publish_dt):
    page_id=os.getenv("META_PAGE_ID")
    token=os.getenv("META_PAGE_ACCESS_TOKEN")
    if not page_id or not token: raise RuntimeError("Missing META_PAGE_ID or META_PAGE_ACCESS_TOKEN")
    base=f"https://graph.facebook.com/{GRAPH_VERSION}"
    start=requests.post(f"{base}/{page_id}/video_reels",
        data={"upload_phase":"start","access_token":token},timeout=60)
    start.raise_for_status()
    session=start.json()
    video_id=session.get("video_id")
    if not video_id: raise RuntimeError(f"Meta start response missing video_id: {session}")
    size=Path(video_path).stat().st_size
    upload_url=session.get("upload_url") or f"https://rupload.facebook.com/video-upload/{GRAPH_VERSION}/{video_id}"
    with open(video_path,"rb") as f:
        up=requests.post(upload_url,headers={
            "Authorization":f"OAuth {token}","offset":"0",
            "file_size":str(size),"Content-Type":"application/octet-stream"
        },data=f,timeout=(30,900))
    up.raise_for_status()
    finish=requests.post(f"{base}/{page_id}/video_reels",data={
        "upload_phase":"finish","video_id":video_id,"video_state":"SCHEDULED",
        "scheduled_publish_time":str(int(publish_dt.timestamp())),
        "title":episode["title"][:100],"description":episode["description"],
        "access_token":token
    },timeout=60)
    finish.raise_for_status()
    response=finish.json()
    if response.get("success") is False: raise RuntimeError(f"Meta did not accept the Reel: {response}")
    return video_id

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",required=True)
    parser.add_argument("--videos",required=True)
    parser.add_argument("--dry-run",action="store_true")
    args=parser.parse_args()
    data=json.loads(Path(args.input).read_text())
    episodes=data["episodes"]
    if len(episodes)!=4: raise SystemExit("Publishing guard: expected exactly four episodes.")

    control_enabled=os.getenv("AUTOMATION_PUBLISH_ENABLED","false").lower()=="true"
    event_name=os.getenv("EVENT_NAME", "schedule")
    manual_requested=os.getenv("PUBLISH_REQUESTED","false").lower()=="true"
    auto_enabled=os.getenv("ENABLE_AUTO_PUBLISH","false").lower()=="true"
    enabled=publishing_allowed(event_name, manual_requested, control_enabled, auto_enabled)
    dry_run=args.dry_run or not enabled
    if dry_run:
        existing=cloudflare_get(data["runDate"])
        for i,episode in enumerate(episodes):
            dt=scheduled_at(data["runDate"],episode.get("publishTime",PUBLISH_TIMES[i]))
            video=Path(args.videos)/f'{episode["id"]}.mp4'
            if not video.exists(): raise SystemExit(f"Missing video: {video}")
            row=existing.get(episode["id"],{})
            yt_status=row.get("youtube_status","pending")
            fb_status=row.get("facebook_status","pending")
            cloudflare_upsert(episode,dt,yt_status,row.get("youtube_video_id"),fb_status,row.get("facebook_video_id"))
            print(f"DRY RUN {episode['id']}: {video.name} -> {iso_utc(dt)} (YouTube + Facebook); saved rendered status to D1")
        return

    existing=cloudflare_get(data["runDate"])
    try: yt_token=get_youtube_token()
    except Exception as e:
        yt_token=None
        print(f"YouTube authorization unavailable: {e}",file=sys.stderr)

    failures=[]
    for i,episode in enumerate(episodes):
        dt=scheduled_at(data["runDate"],episode.get("publishTime",PUBLISH_TIMES[i]))
        video=Path(args.videos)/f'{episode["id"]}.mp4'
        if not video.exists(): raise SystemExit(f"Missing video: {video}")
        # Do not accidentally publish immediately if the workflow starts after a slot.
        if dt <= datetime.now(ZoneInfo(TIMEZONE)) + timedelta(minutes=10):
            print(f"SKIP missed/too-soon slot {episode['id']} at {dt.isoformat()}")
            continue
        row=existing.get(episode["id"],{})
        yt_status=row.get("youtube_status","pending")
        yt_id=row.get("youtube_video_id")
        fb_status=row.get("facebook_status","pending")
        fb_id=row.get("facebook_video_id")

        if yt_status not in ("scheduled","published"):
            try:
                if not yt_token: raise RuntimeError("YouTube token is unavailable")
                yt_id=youtube_upload(video,episode,dt,yt_token)
                yt_status="scheduled"
                print(f"YouTube scheduled: {episode['id']} -> {yt_id}")
            except Exception as e:
                yt_status="failed"
                failures.append(f"YouTube {episode['id']}: {e}")
                print(f"YouTube failed for {episode['id']}: {e}",file=sys.stderr)

        # Persist YouTube outcome before attempting Facebook, so retries don't duplicate it.
        cloudflare_upsert(episode,dt,yt_status,yt_id,fb_status,fb_id)

        if fb_status not in ("scheduled","published"):
            try:
                fb_id=facebook_upload(video,episode,dt)
                fb_status="scheduled"
                print(f"Facebook Reel scheduled: {episode['id']} -> {fb_id}")
            except Exception as e:
                fb_status="failed"
                failures.append(f"Facebook {episode['id']}: {e}")
                print(f"Facebook failed for {episode['id']}: {e}",file=sys.stderr)

        cloudflare_upsert(episode,dt,yt_status,yt_id,fb_status,fb_id)

    if failures:
        print("One or more publishing jobs failed; successful platform uploads were saved to D1 and will be skipped on retry.",file=sys.stderr)
        sys.exit(1)

if __name__=="__main__":
    main()
