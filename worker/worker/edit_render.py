"""Cut a new file from the full game. The approved clip's files are never inputs or outputs."""
from __future__ import annotations

import subprocess
from pathlib import Path

from worker.clip import cut_clip, poster_jpeg, poster_moment, probe
from worker.render_vertical import render_vertical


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
    caption = (title or "").strip() or None
    if aspect == "wide":
        if progress:
            progress(1, 4)
        cut_clip(src, dest, start, end)
        if caption:
            decorated = str(Path(dest).with_name("titled.mp4"))
            _burn_title(dest, Path(decorated), caption)
            dest_final = decorated
        else:
            dest_final = dest
        if progress:
            progress(3, 4)
    else:
        crop = 810 * max(1, width) / 1920
        center = {"left": crop / 2, "right": width - crop / 2}.get(framing, width / 2)
        render_vertical(
            src,
            dest,
            start,
            end,
            [{"t": start, "x": center}, {"t": end, "x": center}],
            scoreboard,
            upscale=False,
            progress=progress,
            score_strip=True,
            caption=caption,
        )
        dest_final = dest
    meta = probe(dest_final)
    poster_jpeg(dest_final, poster, poster_moment(float(meta.get("duration") or (end - start))))
    if progress:
        progress(4, 4)
    return {
        "path": dest_final,
        "width": 1080 if aspect != "wide" else int(meta["width"]),
        "height": 1920 if aspect != "wide" else int(meta["height"]),
        "duration": float(meta.get("duration") or max(0.4, end - start)),
    }
