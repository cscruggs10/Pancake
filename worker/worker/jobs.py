"""Run one claimed job. Temp files stay on the worker machine."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from worker.api import Api
from worker.clip import cut_clip, poster_jpeg, poster_moment, probe, remux_mov, thumbnail
from worker.edit_render import render_edit_file
from worker.locate import hint_seconds, locate_play
from worker.render_vertical import render_vertical
from worker.scoreboard import Reading, detect_scoreboard, sample_video, smooth_readings

CACHE = Path(os.environ.get("PANCAKE_CACHE", "/workspace/volleyball-agent/pancake-cache"))


def _sources() -> dict:
    path = CACHE / "sources.json"
    return json.loads(path.read_text()) if path.exists() else {}


def _remember_source(game_id: str, url: str) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    data = _sources()
    data[str(game_id)] = url
    (CACHE / "sources.json").write_text(json.dumps(data))


def get_source(api: Api, job: dict, dest: Path, server_url: str | None = None, source_url: str | None = None) -> None:
    """Full game video lives on this box. Order: local cache, source link, then a legacy server copy."""
    game_id = str(job.get("gameId") or "")
    cached = CACHE / game_id / "original.mp4"
    if cached.exists() and cached.stat().st_size > 0:
        print(f"using cached full video for {game_id}", flush=True)
        if dest.exists() or dest.is_symlink():
            dest.unlink()
        os.symlink(cached, dest)
        return
    payload = job.get("payload") or {}
    url = source_url or payload.get("sourceUrl") or job.get("sourceUrl") or _sources().get(game_id)
    if url:
        print(f"downloading full video from source for {game_id}", flush=True)
        _remember_source(game_id, str(url))
        cached.parent.mkdir(parents=True, exist_ok=True)
        _ytdlp(str(url), cached, api, job)
        if dest.exists() or dest.is_symlink():
            dest.unlink()
        os.symlink(cached, dest)
        return
    legacy = server_url or job.get("videoUrl")
    if not legacy:
        raise RuntimeError("No local copy and no source link for this game.")
    print("falling back to server copy of the video", flush=True)
    api.download(legacy, str(dest))


def release_game(game_id: str) -> bool:
    """Delete the cached full video. Called only after the family marks the game done."""
    folder = CACHE / str(game_id)
    if folder.exists():
        shutil.rmtree(folder, ignore_errors=True)
        print(f"released cached full video for {game_id}", flush=True)
        return True
    return False


def _release(api: Api, job: dict) -> None:
    payload = job.get("payload") or {}
    game_id = job.get("gameId") or payload.get("gameId")
    if not game_id:
        raise RuntimeError("release_game needs a game id")
    release_game(str(game_id))
    api.complete(job["id"], {"released": True})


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
        "release_game": _release,
        "preview_frames": _preview_frames,
        "clip_poster": _clip_poster,
        "clip_preview": _clip_preview,
    }
    handler = handlers.get(kind)
    if not handler:
        raise RuntimeError(f"unknown job type {kind}")
    handler(api, job)


def _check(api: Api, job: dict, progress: int, message: str) -> None:
    print(f"[{job['type']}] {progress}% {message}", flush=True)
    if api.progress(job["id"], progress, message):
        raise Cancelled("cancelled")


def preview_times(duration: float) -> list[float]:
    """Moments well after warmups. Five samples from 20% to 60% of the film."""
    if duration <= 1:
        return [max(0.0, duration * 0.4)]
    times: list[float] = []
    for frac in (0.20, 0.30, 0.40, 0.50, 0.60):
        moment = min(max(0.5, duration * frac), max(0.5, duration - 0.25))
        if not times or moment - times[-1] > 0.35:
            times.append(moment)
    return times or [duration * 0.4]


def score_preview_frame(frame) -> float:
    """Prefer a frame with text-like contrast in the top and bottom bands, where scoreboards sit."""
    import cv2

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    height = gray.shape[0]
    bands = (gray[: max(1, int(height * 0.18))], gray[int(height * 0.75) :])
    score = 0.0
    for band in bands:
        if band.size == 0:
            continue
        edges = cv2.Canny(band, 60, 140)
        score += float(edges.mean()) + float(band.std()) * 0.2
    return score


def choose_preview_frames(src: str, duration: float, dest_dir: Path) -> tuple[Path, list[Path]]:
    """Save candidate frames and return (best, all in time order). Falls back to about 40% of duration."""
    import cv2

    dest_dir.mkdir(parents=True, exist_ok=True)
    times = preview_times(duration)
    cap = cv2.VideoCapture(src)
    saved: list[tuple[float, float, Path]] = []
    try:
        for index, moment in enumerate(times):
            cap.set(cv2.CAP_PROP_POS_MSEC, moment * 1000)
            ok, frame = cap.read()
            if not ok or frame is None:
                continue
            path = dest_dir / f"{index}.jpg"
            cv2.imwrite(str(path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
            saved.append((score_preview_frame(frame), moment, path))
    finally:
        cap.release()
    if not saved:
        fallback = max(0.2, duration * 0.4)
        path = dest_dir / "0.jpg"
        thumbnail(str(src), str(path), fallback)
        return path, [path]
    best = max(saved, key=lambda item: item[0])
    ordered = [item[2] for item in saved]
    return best[2], ordered


def _store_previews(api: Api, family: str, game_id: str, best: Path, frames: list[Path]) -> tuple[str, list[str], int]:
    keys: list[str] = []
    best_index = 0
    for index, path in enumerate(frames):
        key = f"{family}/{game_id}/frames/{index}.jpg"
        api.upload(str(path), key, "image/jpeg")
        keys.append(key)
        if path == best:
            best_index = index
    preview_key = f"{family}/{game_id}/preview.jpg"
    api.upload(str(best), preview_key, "image/jpeg")
    return preview_key, keys, best_index


def _ingest(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 5, "Retrieving video")
        if payload.get("sourceType") == "youtube":
            _remember_source(job["gameId"], payload["sourceUrl"])
            get_source(api, job, src, source_url=payload["sourceUrl"])
        else:
            api.download(job["videoUrl"], str(src))
        meta = probe(str(src))
        _check(api, job, 40, "Preparing")
        best, frames = choose_preview_frames(str(src), float(meta["duration"] or 0), tmp / "frames")
        import cv2

        frame = cv2.imread(str(best))
        box = detect_scoreboard(frame) if frame is not None else None
        family = job["familyId"]
        game_id = job["gameId"]
        video_key = f"{family}/{game_id}/original.mp4"
        _check(api, job, 70, "Storing preview")
        youtube = payload.get("sourceType") == "youtube"
        if not youtube:
            api.upload(str(src), video_key, "video/mp4")
        preview_key, preview_keys, preview_index = _store_previews(api, family, game_id, best, frames)
        result = {
            "previewKey": preview_key,
            "previewKeys": preview_keys,
            "previewIndex": preview_index,
            "durationSec": meta["duration"],
            "width": meta["width"],
            "height": meta["height"],
            "fps": meta["fps"],
            "youtubeId": payload.get("youtubeId"),
            "scoreboard": box,
        }
        if youtube:
            result["videoLocal"] = True
        else:
            result["videoKey"] = video_key
        api.complete(job["id"], result)
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _ytdlp(url: str, dest: Path, api: Api | None = None, job: dict | None = None) -> None:
    proc = subprocess.Popen(
        [
            "yt-dlp",
            "--no-playlist",
            "-f", "bv*[height<=1080]+ba/b[height<=1080]/best",
            "--merge-output-format", "mp4",
            "-o", str(dest),
            url,
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    waited = 0
    limit = 30 * 60
    while proc.poll() is None:
        if waited >= limit:
            proc.kill()
            proc.communicate()
            raise RuntimeError("video download passed its 30 minute deadline")
        try:
            proc.wait(timeout=20)
        except subprocess.TimeoutExpired:
            waited += 20
            if api and job:
                _check(api, job, min(35, 5 + waited // 30), "Retrieving video")
    stdout, stderr = proc.communicate()
    if proc.returncode != 0 or not dest.exists():
        tail = (stderr or stdout or "yt-dlp failed").strip()[-2000:]
        raise RuntimeError(tail)


def _preview_frames(api: Api, job: dict) -> None:
    """Grab mid-game frames for a game that only has the warmup still. Does not reprocess clips."""
    tmp = Path(tempfile.mkdtemp(prefix="pancake-preview-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 10, "Finding a frame with the score")
        get_source(api, job, src)
        meta = probe(str(src))
        best, frames = choose_preview_frames(str(src), float(meta["duration"] or 0), tmp / "frames")
        preview_key, preview_keys, preview_index = _store_previews(api, job["familyId"], job["gameId"], best, frames)
        api.complete(job["id"], {"previewKey": preview_key, "previewKeys": preview_keys, "previewIndex": preview_index})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _index(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-idx-"))
    try:
        src = tmp / "original.mp4"
        _check(api, job, 10, "Preparing")
        get_source(api, job, src)
        def on_sample(done: float, total: float) -> None:
            pct = 10 + int(80 * done / max(1.0, total))
            _check(api, job, pct, "Reading the scoreboard")

        readings = sample_video(str(src), payload["box"], step=1.0, progress=on_sample)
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
        clips = [clip for clip in bundle["clips"] if not clip.get("deletedAt")]
        targets = [clip for clip in clips if only_id is None or clip["id"] == only_id]
        if only_id and not targets:
            print(f"play {only_id} is gone, cancelling quietly", flush=True)
            api.complete(job["id"], {"clips": [], "cancelled": True})
            return
        src = tmp / "original.mp4"
        _check(api, job, 5, "Preparing clips")
        get_source(api, job, src, server_url=game.get("videoUrl"), source_url=game.get("sourceUrl"))
        samples = _readings_from_bundle(bundle)
        anchor = _anchor(clips)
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
                _check(api, job, 10 + int(70 * index / max(1, len(targets))), "Cutting")
                cut_clip(str(src), str(raw), found["startSec"], found["endSec"])
                poster_jpeg(str(raw), str(thumb), poster_moment(found["endSec"] - found["startSec"]))
                raw_key = f"{family}/{game_id}/clips/{clip['id']}/raw.mp4"
                poster_key = f"{family}/{game_id}/clips/{clip['id']}/poster.jpg"
                _check(api, job, 10 + int(70 * index / max(1, len(targets))), "Uploading clip")
                api.upload(str(raw), raw_key, "video/mp4")
                api.upload(str(thumb), poster_key, "image/jpeg")
                result["rawKey"] = raw_key
                result["posterKey"] = poster_key
                result["thumbKey"] = poster_key
            results.append(result)
        api.complete(job["id"], {"clips": results})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _clip_poster(api: Api, job: dict) -> None:
    """Backfill a poster from the clip file already stored. A missing file is skipped quietly."""
    payload = job.get("payload") or {}
    url = payload.get("clipUrl")
    if not url:
        print(f"clip {job.get('clipId')} has no file for a poster, skipping", flush=True)
        api.complete(job["id"], {"skipped": True})
        return
    tmp = Path(tempfile.mkdtemp(prefix="pancake-poster-"))
    try:
        src = tmp / "clip.mp4"
        _check(api, job, 20, "Grabbing a poster frame")
        api.download(str(url), str(src))
        meta = probe(str(src))
        poster = tmp / "poster.jpg"
        poster_jpeg(str(src), str(poster), poster_moment(float(meta.get("duration") or 0)))
        key = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/poster.jpg"
        api.upload(str(poster), key, "image/jpeg")
        api.complete(job["id"], {"posterKey": key, "thumbKey": key})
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
        get_source(api, job, src)
        raw = tmp / "raw.mp4"
        thumb = tmp / "thumb.jpg"
        start, end = float(payload["startSec"]), float(payload["endSec"])
        cut_clip(str(src), str(raw), start, end)
        poster_jpeg(str(raw), str(thumb), poster_moment(end - start))
        family, game_id, clip_id = job["familyId"], job["gameId"], job["clipId"]
        raw_key = f"{family}/{game_id}/clips/{clip_id}/raw.mp4"
        poster_key = f"{family}/{game_id}/clips/{clip_id}/poster.jpg"
        _check(api, job, 80, "Uploading clip")
        api.upload(str(raw), raw_key, "video/mp4")
        api.upload(str(thumb), poster_key, "image/jpeg")
        api.complete(job["id"], {"clipId": clip_id, "rawKey": raw_key, "posterKey": poster_key, "thumbKey": poster_key, "startSec": start, "endSec": end})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _vertical(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-v-"))
    try:
        src = tmp / "original.mp4"
        get_source(api, job, src)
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


def _clip_preview(api: Api, job: dict) -> None:
    """Cut the editor window, including 10s before and after the approved clip. The full game stays on this box."""
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-preview-"))
    try:
        src = tmp / "original.mp4"
        get_source(api, job, src)
        dest = tmp / "preview.mp4"
        start, end = float(payload["startSec"]), float(payload["endSec"])
        _check(api, job, 20, "Cutting the trim preview")
        cut_clip(str(src), str(dest), start, end)
        key = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/preview.mp4"
        api.upload(str(dest), key, "video/mp4")
        api.complete(job["id"], {"previewKey": key, "previewStartSec": start})
    except Cancelled:
        return
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _edit(api: Api, job: dict) -> None:
    payload = job["payload"]
    tmp = Path(tempfile.mkdtemp(prefix="pancake-edit-"))
    try:
        src = tmp / "original.mp4"
        get_source(api, job, src)
        edit_id = str(payload.get("editId") or job["id"])
        dest = tmp / "video.mp4"
        poster = tmp / "poster.jpg"
        start, end = float(payload["startSec"]), float(payload["endSec"])
        aspect = payload.get("aspect") or "vertical"
        title = (payload.get("title") or payload.get("caption") or "").strip() or None

        def progress(done, total):
            pct = 8 + int(84 * done / max(1, total))
            if api.progress(job["id"], pct, f"Rendering edit {done}/{total}"):
                raise Cancelled("cancelled")

        _check(api, job, 5, "Cutting a new edit from the full game")
        rendered = render_edit_file(
            str(src),
            str(dest),
            str(poster),
            start,
            end,
            aspect,
            payload.get("framing") or "center",
            title,
            payload.get("scoreboard"),
            int(payload.get("width") or 1920),
            progress=progress,
        )
        base = f"{job['familyId']}/{job['gameId']}/clips/{job['clipId']}/edits/{edit_id}"
        video_key = f"{base}/video.mp4"
        poster_key = f"{base}/poster.jpg"
        api.upload(rendered["path"], video_key, "video/mp4")
        api.upload(str(poster), poster_key, "image/jpeg")
        api.complete(job["id"], {
            "editId": payload.get("editId") or None,
            "videoKey": video_key,
            "posterKey": poster_key,
            "storageKey": video_key,
            "width": rendered["width"],
            "height": rendered["height"],
            "durationSec": rendered["duration"],
        })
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
