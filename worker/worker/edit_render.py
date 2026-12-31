"""Cut a new file from the full game. The approved clip's files are never inputs or outputs."""
from __future__ import annotations

import subprocess
from pathlib import Path

from worker.clip import cut_clip, poster_jpeg, poster_moment, probe


def _burn_title(src: str, dest: Path, title: str) -> None:
    safe = title.replace("\\", "").replace(":", "\\:").replace("'", "")[:80]
    text = (
        "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
        f"text='{safe}':fontsize=36:fontcolor=white:borderw=2:x=(w-text_w)/2:y=48"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", text,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-pix_fmt", "yuv420p", "-profile:v", "high",
            "-c:a", "aac", "-movflags", "+faststart",
            str(dest),
        ],
        check=True,
    )


def render_edit_file(
    src: str,
    dest: str,
    poster: str,
    start: float,
    end: float,
    aspect: str,
    framing: str,
    title: str | None,
    scoreboard: dict | None,
    width: int,
    progress=None,
) -> dict:
    # Trim only: keep the source framing. Crop, title, and the score band are not applied.
    del aspect, framing, title, scoreboard, width
    if progress:
        progress(1, 4)
    cut_clip(src, dest, start, end)
    dest_final = dest
    if progress:
        progress(3, 4)
    meta = probe(dest_final)
    poster_jpeg(dest_final, poster, poster_moment(float(meta.get("duration") or (end - start))))
    if progress:
        progress(4, 4)
    return {
        "path": dest_final,
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "duration": float(meta.get("duration") or max(0.4, end - start)),
    }
