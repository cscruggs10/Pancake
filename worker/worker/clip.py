"""Cut a 16:9 H.264 clip with audio and a JPEG thumbnail."""
from __future__ import annotations

import subprocess
from pathlib import Path


def cut_clip(src: str, dest: str, start: float, end: float) -> None:
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    duration = max(0.4, end - start)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-ss", f"{max(0.0, start):.3f}",
            "-i", src,
            "-t", f"{duration:.3f}",
            "-map", "0:v:0", "-map", "0:a?",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-pix_fmt", "yuv420p", "-profile:v", "high",
            "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart",
            dest,
        ],
        check=True,
    )


def poster_moment(duration: float) -> float:
    """A frame from the middle of the clip."""
    if duration <= 0.4:
        return 0.1
    return max(0.1, duration / 2)


def poster_jpeg(src: str, dest: str, at: float) -> None:
    """Decode to the requested time so the JPEG is a real frame, not a black seek."""
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", src,
            "-ss", f"{max(0.0, at):.3f}",
            "-frames:v", "1",
            "-q:v", "2",
            dest,
        ],
        check=True,
    )


def thumbnail(src: str, dest: str, at: float) -> None:
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-ss", f"{max(0.0, at):.3f}",
            "-i", src,
            "-frames:v", "1",
            "-q:v", "3",
            dest,
        ],
        check=True,
    )


def remux_mov(src: str, dest: str) -> None:
    """H.264 + AAC in a .mov container. Drive's preview was failing on .mp4."""
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", src,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-pix_fmt", "yuv420p", "-profile:v", "high",
            "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart",
            dest,
        ],
        check=True,
    )


def probe(path: str) -> dict:
    import json

    raw = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_streams", "-show_format", path,
        ]
    )
    data = json.loads(raw)
    video = next(stream for stream in data["streams"] if stream["codec_type"] == "video")
    audio = next((stream for stream in data["streams"] if stream["codec_type"] == "audio"), None)
    return {
        "width": int(video["width"]),
        "height": int(video["height"]),
        "duration": float(data["format"].get("duration") or 0),
        "hasAudio": audio is not None,
        "fps": _fps(video.get("avg_frame_rate") or "0/1"),
    }


def _fps(value: str) -> float:
    num, _, den = value.partition("/")
    if not den or den == "0":
        return float(num or 0)
    return float(num) / float(den)
