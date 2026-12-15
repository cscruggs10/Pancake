import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker.locate import hint_seconds, locate_play
from worker.scoreboard import Reading
from worker.suggested_plays import suggest
from worker.timing import window_around_score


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
    assert found["endSec"] == 13
    assert found["actionAt"] == 12


def test_swapped_order_in_the_same_set_matches():
    found = locate_play(samples(), set_number=1, score_for=3, score_against=5, team_side="left", duration=24)
    assert found["status"] == "ready"
    assert found["matchKind"] == "swapped"
    assert found["matchedFor"] == 5
    assert found["matchedAgainst"] == 3
    assert found["startSec"] == 6


def test_entered_order_wins_when_both_orders_are_in_the_set():
    rows = samples() + [Reading(30.0, 1, 3, 5, "SET 1 3 5")]
    found = locate_play(rows, set_number=1, score_for=5, score_against=3, team_side="left", duration=40)
    assert found["matchKind"] == "exact"
    assert found["matchedFor"] == 5
    assert found["startSec"] == 6


def test_missing_score_stays_in_set():
    found = locate_play(samples(), set_number=1, score_for=8, score_against=8, team_side="left", duration=24)
    assert found["status"] == "not_found"
    assert found["error"] == "Couldn't find set 1, 8-8 yet"
    assert found["startSec"] is None


def test_other_set_is_not_a_match():
    rows = samples() + [Reading(40.0, 2, 22, 17, "SET 2 22 17")]
    found = locate_play(rows, set_number=2, score_for=5, score_against=3, team_side="left", duration=50)
    assert found["status"] == "not_found"
    assert found["error"] == "Couldn't find set 2, 5-3 yet"
    same = locate_play(rows, set_number=2, score_for=22, score_against=17, team_side="left", duration=50)
    assert same["status"] == "ready"
    assert same["startSec"] == 40


def test_right_side_team():
    found = locate_play(samples(), set_number=1, score_for=3, score_against=5, team_side="right", duration=24)
    assert found["matchKind"] == "exact"
    assert found["scoreAt"] == 6


def test_empty_set_is_not_found():
    found = locate_play([], set_number=2, score_for=22, score_against=17, team_side="left", duration=24, hint_t=9)
    assert found["status"] == "not_found"
    assert found["error"] == "Couldn't find set 2, 22-17 yet"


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


def test_short_score_still_matches_that_score():
    rows = []
    for t, left, right in [(0, 12, 12), (4, 12, 12), (8, 12, 12), (10, 13, 12), (10.4, 13, 13)]:
        rows.append(Reading(float(t), 1, left, right, f"{left} {right}"))
    found = locate_play(rows, set_number=1, score_for=13, score_against=12, team_side="left", duration=20)
    assert found["status"] == "ready"
    assert found["matchKind"] == "exact"
    assert found["startSec"] == 10
    assert found["endSec"] == 11.4


def test_missing_score_does_not_use_another_rally():
    found = locate_play(samples(), set_number=1, score_for=6, score_against=3, team_side="left", duration=24)
    assert found["status"] == "not_found"
    assert found["error"] == "Couldn't find set 1, 6-3 yet"
