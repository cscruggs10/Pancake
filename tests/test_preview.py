import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.jobs import preview_times, score_preview_frame


def test_preview_times_skip_warmups():
    times = preview_times(3600)
    assert times[0] == 720
    assert times[-1] == 2160
    assert all(720 <= moment <= 2160 for moment in times)
    assert len(times) == 5


def test_a_scoreboard_band_outranks_a_flat_warmup_frame():
    flat = np.full((180, 320, 3), 40, dtype=np.uint8)
    busy = flat.copy()
    band = busy[140:175, 40:280]
    band[:] = 12
    band[:, 20:40] = 240
    band[:, 80:110] = 240
    band[:, 150:190] = 240
    assert score_preview_frame(busy) > score_preview_frame(flat)
