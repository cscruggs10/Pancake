import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.clip import poster_moment


def test_poster_is_the_middle_of_the_clip():
    assert poster_moment(8) == 4
    assert poster_moment(2) == 1
    assert poster_moment(0.2) == 0.1
