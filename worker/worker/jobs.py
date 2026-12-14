"""Run one claimed job. Temp files stay on the worker machine."""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from worker.api import Api
from worker.clip import cut_clip, probe, remux_mov, thumbnail
from worker.locate import hint_seconds, locate_play
from worker.render_vertical import render_vertical
from worker.scoreboard import Reading, detect_scoreboard, sample_video, smooth_readings


class Cancelled(Exception):
    pass


def run_job(api: Api, job: dict) -> None:
    kind = job["type"]
    handlers = {
        "ingest": _ingest,
        "index_scoreboard": _index,
        "process_plays": _process_plays,
        "resolve_clip": _resolve_one,
        "render_clip": _render_clip,
        "render_vertical": _vertical,
        "render_edit": _edit,
        "export_mov": _export_mov,
    }
    handler = handlers.get(kind)
    if not handler:
        raise RuntimeError(f"unknown job type {kind}")
    handler(api, job)


def _check(api: Api, job: dict, progress: int, message: str) -> None:
    print(f"[{job['type']}] {progress}% {message}", flush=True)
    if api.progress(job["id"], progress, message):
        raise Cancelled("cancelled")


def _ingest(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 5, "Retrieving video")
        if payload.get("sourceType") == "youtube":
            _ytdlp(payload["sourceUrl"], src)
        else:
            api.download(job["videoUrl"], str(src))
        meta = probe(str(src))
        _check(api, job, 40, "Preparing")
        cap_at = min(2.0, max(0.2, meta["duration"] * 0.1))
        preview = tmp / "preview.jpg"
        thumbnail(str(src), str(preview), cap_at)
        import cv2

        frame = cv2.imread(str(preview))
        box = detect_scoreboard(frame) if frame is not None else None
        family = job["familyId"]
        game_id = job["gameId"]
        video_key = f"{family}/{game_id}/original.mp4"
        preview_key = f"{family}/{game_id}/preview.jpg"
        _check(api, job, 70, "Storing video")
        api.upload(str(src), video_key, "video/mp4")
        api.upload(str(preview), preview_key, "image/jpeg")
        api.complete(
            job["id"],
            {
                "videoKey": video_key,
                "previewKey": preview_key,
                "durationSec": meta["duration"],
                "width": meta["width"],
                "height": meta["height"],
                "fps": meta["fps"],
                "youtubeId": payload.get("youtubeId"),
                "scoreboard": box,
            },
        )
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _ytdlp(url: str, dest: Path) -> None:
    proc = subprocess.run(
        [
            "yt-dlp",
            "--no-playlist",
            "-f", "bv*[height<=1080]+ba/b[height<=1080]/best",
            "--merge-output-format", "mp4",
            "-o", str(dest),
            url,
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not dest.exists():
        tail = (proc.stderr or proc.stdout or "yt-dlp failed").strip()[-2000:]
        raise RuntimeError(tail)


def _index(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-idx-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 10, "Preparing")
        api.download(job["videoUrl"], str(src))
        readings = sample_video(str(src), payload["box"], step=1.0)
        stable = smooth_readings(readings)
        # Keep the raw samples so a miss can be debugged, but prefer stable rows
        # when both exist. The web stores whatever we return.
        rows = stable or readings
        api.complete(
            job["id"],
            {
                "samples": [
                    {
                        "t": row.t,
                        "setNumber": row.set_number,
                        "leftScore": row.left,
                        "rightScore": row.right,
                        "rawText": row.raw,
                    }
                    for row in rows
                ]
            },
        )
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _readings_from_bundle(bundle: dict) -> list[Reading]:
    return [
        Reading(
            float(row["t"]),
            row.get("setNumber"),
            row.get("leftScore"),
            row.get("rightScore"),
            row.get("rawText") or "",
        )
        for row in bundle.get("samples") or []
    ]


def _anchor(clips: list[dict]) -> dict | None:
    anchors = [clip for clip in clips if clip.get("isAnchor") and clip.get("anchorVideoSec") is not None and not clip.get("deletedAt")]
    return anchors[0] if anchors else None


def _process_plays(api: Api, job: dict) -> None:
    _resolve_many(api, job, only_id=None)


def _resolve_one(api: Api, job: dict) -> None:
    _resolve_many(api, job, only_id=job["payload"]["clipId"])


def _resolve_many(api: Api, job: dict, only_id: str | None) -> None:
    tmp = Path(tempfile.mkdtemp(prefix="pancake-clips-"))
    try:
        bundle = api.bundle(job["gameId"])
        game = bundle["game"]
        if not game.get("videoUrl"):
            raise RuntimeError("This game has no video yet.")
        src = tmp / "original.mp4"
        _check(api, job, 5, "Preparing clips")
        api.download(game["videoUrl"], str(src))
        samples = _readings_from_bundle(bundle)
        clips = [clip for clip in bundle["clips"] if not clip.get("deletedAt")]
        anchor = _anchor(clips)
        targets = [clip for clip in clips if only_id is None or clip["id"] == only_id]
        if only_id is None:
            targets = [clip for clip in targets if clip["status"] in ("logged", "queued", "failed")]
        results = []
        family = job["familyId"]
        game_id = job["gameId"]
        for index, clip in enumerate(targets):
            _check(api, job, 10 + int(70 * index / max(1, len(targets))), f"Pancake is finding set {clip['setNumber']}, {clip['scoreFor']}-{clip['scoreAgainst']}")
            hint = hint_seconds(clip, anchor)
            found = locate_play(
                samples,
                set_number=int(clip["setNumber"]),
                score_for=int(clip["scoreFor"]),
                score_against=int(clip["scoreAgainst"]),
                team_side=game.get("teamSide") or "left",
                duration=float(game["durationSec"] or 0),
                hint_t=hint,
            )
            result = {"clipId": clip["id"], **found}
            if found["status"] in ("ready", "suggested") and found.get("startSec") is not None and found.get("endSec") is not None:
                raw = tmp / f"{clip['id']}.mp4"
                thumb = tmp / f"{clip['id']}.jpg"
                cut_clip(str(src), str(raw), found["startSec"], found["endSec"])
                thumbnail(str(raw), str(thumb), max(0.1, (found["endSec"] - found["startSec"]) / 2))
                raw_key = f"{family}/{game_id}/clips/{clip['id']}/raw.mp4"
                thumb_key = f"{family}/{game_id}/clips/{clip['id']}/thumb.jpg"
                api.upload(str(raw), raw_key, "video/mp4")
                api.upload(str(thumb), thumb_key, "image/jpeg")
                result["rawKey"] = raw_key
                result["thumbKey"] = thumb_key
            results.append(result)
        api.complete(job["id"], {"clips": results})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _render_clip(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-cut-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 10, "Cutting clip")
        api.download(job["videoUrl"], str(src))
        raw = tmp / "raw.mp4"
        thumb = tmp / "thumb.jpg"
        start, end = float(payload["startSec"]), float(payload["endSec"])
        cut_clip(str(src), str(raw), start, end)
        thumbnail(str(raw), str(thumb), max(0.1, (end - start) / 2))
        family, game_id, clip_id = job["familyId"], job["gameId"], job["clipId"]
        raw_key = f"{family}/{game_id}/clips/{clip_id}/raw.mp4"
        thumb_key = f"{family}/{game_id}/clips/{clip_id}/thumb.jpg"
        api.upload(str(raw), raw_key, "video/mp4")
        api.upload(str(thumb), thumb_key, "image/jpeg")
        api.complete(job["id"], {"clipId": clip_id, "rawKey": raw_key, "thumbKey": thumb_key, "startSec": start, "endSec": end})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _vertical(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-v-"))
    try:
        src = tmp / "original.mp4"
        api.download(job["videoUrl"], str(src))
        dest = tmp / "vertical.mp4"
        upscale = bool(payload.get("upscale")) and os.environ.get("UPSCALE_ENABLED") == "true"

        def progress(done, total):
            pct = 5 + int(90 * done / max(1, total))
            label = "Upscaling" if upscale else "Rendering vertical"
            if api.progress(job["id"], pct, f"{label} {done}/{total}"):
                raise Cancelled("cancelled")

        _check(api, job, 2, "Upscaling" if upscale else "Rendering vertical")
        render_vertical(
            str(src),
            str(dest),
            float(payload["startSec"]),
            float(payload["endSec"]),
            payload.get("keyframes") or [],
            payload.get("scoreboard"),
            upscale=upscale,
            progress=progress,
        )
        suffix = "vertical-hd.mp4" if upscale else "vertical.mp4"
        key = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/{suffix}"
        api.upload(str(dest), key, "video/mp4")
        api.complete(job["id"], {"storageKey": key, "width": 1080, "height": 1920})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _edit(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-edit-"))
    try:
        src = tmp / "original.mp4"
        api.download(job["videoUrl"], str(src))
        dest = tmp / "edit.mp4"
        start, end = float(payload["startSec"]), float(payload["endSec"])
        aspect = payload.get("aspect") or "vertical"
        caption = (payload.get("caption") or "").strip() or None
        score_strip = bool(payload.get("scoreStrip", True))
        _check(api, job, 8, "Pancake is editing the clip")
        if aspect == "wide":
            cut_clip(str(src), str(dest), start, end)
            if caption or (score_strip and payload.get("scoreboard")):
                _decorate_wide(str(dest), tmp / "wide.mp4", caption, payload.get("scoreboard") if score_strip else None)
                dest = tmp / "wide.mp4"
            width, height = 1920, 1080
        else:
            width_src = int(payload.get("width") or 1920)
            crop = 810 * width_src / 1920
            framing = payload.get("framing") or "center"
            center = {"left": crop / 2, "right": width_src - crop / 2}.get(framing, width_src / 2)
            render_vertical(
                str(src),
                str(dest),
                start,
                end,
                [{"t": start, "x": center}, {"t": end, "x": center}],
                payload.get("scoreboard"),
                score_strip=score_strip,
                caption=caption,
            )
            width, height = 1080, 1920
        key = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/edit.mp4"
        api.upload(str(dest), key, "video/mp4")
        api.complete(job["id"], {"storageKey": key, "width": width, "height": height})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _decorate_wide(src: str, dest: Path, caption: str | None, scoreboard: dict | None) -> None:
    text = ""
    if caption:
        safe = caption.replace("\\", "").replace(":", "\\:").replace("'", "")[:80]
        text = f"drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='{safe}':fontsize=36:fontcolor=white:borderw=2:x=(w-text_w)/2:y=48"
    if scoreboard:
        x, y, w, h = int(scoreboard["x"]), int(scoreboard["y"]), int(scoreboard["w"]), int(scoreboard["h"])
        graph = f"[0:v]split[base][sb];[sb]crop={w}:{h}:{x}:{y},scale=720:-1[strip];[base][strip]overlay=(W-w)/2:H-h-28"
        if text:
            graph += "," + text
        graph += "[v]"
        command = ["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-filter_complex", graph, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-movflags", "+faststart", str(dest)]
    else:
        command = ["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", text, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-movflags", "+faststart", str(dest)]
    subprocess.run(command, check=True)


def _export_mov(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-mov-"))
    try:
        src = tmp / "in.mp4"
        _check(api, job, 20, "Preparing Drive copy")
        api.download(payload["sourceUrl"], str(src))
        dest = tmp / "drive.mov"
        remux_mov(str(src), str(dest))
        key = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/drive.mov"
        api.upload(str(dest), key, "video/quicktime")
        api.complete(job["id"], {"storageKey": key})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
