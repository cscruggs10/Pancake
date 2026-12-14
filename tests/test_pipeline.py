import sys
import tempfile
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.clip import cut_clip, probe
from worker.locate import locate_play
from worker.render_vertical import render_vertical
from worker.scoreboard import detect_scoreboard, read_crop, sample_video, smooth_readings
from worker.synthetic import make_test_video, scoreboard_image


def test_ocr_reads_synthetic_scoreboard():
    image = scoreboard_image(1, 5, 3)
    bgr = image[:, :, ::-1].copy()
    set_number, left, right, raw = read_crop(bgr)
    assert (set_number, left, right) == (1, 5, 3), raw


def test_video_scoreboard_and_clip(tmp_path=None):
    folder = Path(tempfile.mkdtemp(prefix="pancake-test-"))
    video = folder / "game.mp4"
    info = make_test_video(str(video), fps=8)
    frame = cv2.VideoCapture(str(video))
    frame.set(cv2.CAP_PROP_POS_MSEC, 7000)
    ok, image = frame.read()
    frame.release()
    assert ok
    box = detect_scoreboard(image)
    assert box is not None, "scoreboard was not found"
    assert abs(box["x"] - info["box"]["x"]) <= 80
    assert abs(box["y"] - info["box"]["y"]) <= 40

    readings = smooth_readings(sample_video(str(video), info["box"], step=1.0))
    found = locate_play(readings, set_number=1, score_for=5, score_against=3, team_side="left", duration=info["duration"])
    assert found["matchKind"] == "exact", found
    assert abs(found["scoreAt"] - 6) <= 1.25

    raw = folder / "clip.mp4"
    cut_clip(str(video), str(raw), found["startSec"], found["endSec"])
    meta = probe(str(raw))
    assert meta["hasAudio"]
    assert meta["width"] == 1920
    assert 2 < meta["duration"] < 8

    vertical = folder / "vertical.mp4"
    render_vertical(
        str(video),
        str(vertical),
        found["startSec"],
        found["endSec"],
        [{"t": found["startSec"], "x": 700}, {"t": found["endSec"], "x": 1100}],
        info["box"],
        upscale=False,
    )
    vmeta = probe(str(vertical))
    assert (vmeta["width"], vmeta["height"]) == (1080, 1920)
    assert vmeta["hasAudio"]
