import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.clip import poster_moment


def test_poster_is_one_and_a_half_seconds_in_or_the_middle():
    assert poster_moment(8) == 1.5
    assert poster_moment(2) == 1
    assert poster_moment(0.2) == 0.1
