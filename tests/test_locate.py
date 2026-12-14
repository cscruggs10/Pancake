import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.locate import hint_seconds, locate_play
from worker.scoreboard import Reading
from worker.suggested_plays import suggest
from worker.timing import PRE_ACTION, SCOREBOARD_LAG, window_around_score


def samples():
    rows = []
    # set 1: 4-3 from 0, 5-3 from 6, 5-4 from 12, 6-4 from 18
    for t, left, right in [(0, 4, 3), (1, 4, 3), (6, 5, 3), (7, 5, 3), (12, 5, 4), (13, 5, 4), (18, 6, 4), (19, 6, 4)]:
        rows.append(Reading(float(t), 1, left, right, f"SET 1 {left} {right}"))
    return rows


def test_exact_window_is_the_rally():
    found = locate_play(samples(), set_number=1, score_for=5, score_against=3, team_side="left", duration=24)
    assert found["status"] == "ready"
    assert found["matchKind"] == "exact"
    assert found["scoreAt"] == 6
    assert found["startSec"] == 6
    assert found["endSec"] == 12
    assert found["actionAt"] == 12 - SCOREBOARD_LAG


def test_swapped_is_suggested_in_plain_language():
    found = locate_play(samples(), set_number=1, score_for=3, score_against=5, team_side="left", duration=24)
    assert found["status"] == "suggested"
    assert found["matchKind"] == "swapped"
    assert "reversed" in found["matchNote"]
    assert found["matchedFor"] == 5
    assert found["matchedAgainst"] == 3


def test_closest_when_score_never_appears():
    found = locate_play(samples(), set_number=1, score_for=8, score_against=8, team_side="left", duration=24)
    assert found["status"] == "suggested"
    assert found["matchKind"] == "closest"
    assert "never shows" in found["matchNote"]
    assert "Closest" in found["matchNote"]


def test_right_side_team():
    found = locate_play(samples(), set_number=1, score_for=3, score_against=5, team_side="right", duration=24)
    assert found["matchKind"] == "exact"
    assert found["scoreAt"] == 6


def test_anchor_when_scoreboard_empty():
    found = locate_play([], set_number=1, score_for=5, score_against=3, team_side="left", duration=24, hint_t=9)
    assert found["status"] == "ready"
    assert found["matchKind"] == "anchor"
    assert "marked" in found["matchNote"]
    assert found["startSec"] == 9 - PRE_ACTION


def test_failed_without_anchor():
    found = locate_play([], set_number=2, score_for=1, score_against=0, team_side="left", duration=24)
    assert found["status"] == "failed"
    assert "Mark one play" in found["error"]


def test_relative_spacing_cancels_tap_delay():
    anchor = {"anchorVideoSec": 10, "wallClock": "2026-12-14T18:00:10+00:00", "isAnchor": True}
    other = {"wallClock": "2026-12-14T18:00:22+00:00", "isAnchor": False}
    assert hint_seconds(other, anchor) == 22
    assert hint_seconds(anchor, None) == 10


def test_window_stays_inside_the_video():
    window = window_around_score(1.0, 24)
    assert window["startSec"] >= 0
    assert window["endSec"] <= 24


def test_suggestions_are_empty_in_v1():
    assert suggest("game") == []


def test_short_rally_falls_back_to_the_point_before():
    rows = []
    for t, left, right in [(0, 12, 12), (4, 12, 12), (8, 12, 12), (10, 13, 12), (10.4, 13, 13)]:
        rows.append(Reading(float(t), 1, left, right, f"{left} {right}"))
    found = locate_play(rows, set_number=1, score_for=13, score_against=12, team_side="left", duration=20)
    assert found["status"] == "suggested"
    assert found["matchKind"] == "previous"
    assert found["matchedFor"] == 12
    assert found["matchedAgainst"] == 12
    assert found["startSec"] == 0
    assert found["endSec"] == 10
    assert "also checked" in found["matchNote"]
    assert "12–12" in found["matchNote"]
    assert "point before" in found["matchNote"]


def test_missing_score_falls_back_to_the_previous_rally():
    found = locate_play(samples(), set_number=1, score_for=6, score_against=3, team_side="left", duration=24)
    assert found["matchKind"] == "previous"
    assert (found["matchedFor"], found["matchedAgainst"]) == (5, 3)
    assert "point before" in found["matchNote"]
