import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.edit_render import render_edit_file


def test_edit_writes_a_new_file_and_poster():
    folder = Path(tempfile.mkdtemp(prefix="pancake-edit-"))
    src = folder / "original.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "lavfi", "-i", "testsrc=size=320x180:rate=8:duration=2",
            "-f", "lavfi", "-i", "sine=frequency=440:duration=2",
            "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
            str(src),
        ],
        check=True,
    )
    sentinel = folder / "raw.mp4"
    sentinel.write_bytes(b"approved-original")
    dest = folder / "edits" / "one" / "video.mp4"
    poster = folder / "edits" / "one" / "poster.jpg"
    rendered = render_edit_file(str(src), str(dest), str(poster), 0.2, 1.2, "vertical", "left", "Title", None, 320)
    assert Path(rendered["path"]).exists()
    assert poster.exists() and poster.stat().st_size > 100
    assert sentinel.read_bytes() == b"approved-original"
    assert rendered["duration"] > 0.5
    assert rendered["width"] == 320
    assert rendered["height"] == 180
