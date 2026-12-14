"""Find the rally that produced a logged score.

Scoreboard readings win. Wall-clock spacing is only a hint, and only after
someone marks one play on the video so the rest can be placed relative to it.
"""
from __future__ import annotations

from worker.scoreboard import Reading
from worker.timing import window_around_action, window_around_score


def _side_scores(reading: Reading, team_side: str) -> tuple[int, int]:
    if team_side == "right":
        return reading.right or -1, reading.left or -1
    return reading.left or -1, reading.right or -1


def _pick(rows: list[Reading], hint_t: float | None) -> Reading:
    if hint_t is None:
        return min(rows, key=lambda row: row.t)
    return min(rows, key=lambda row: (abs(row.t - hint_t), row.t))


def _fmt(us: int, them: int) -> str:
    return f"{us}–{them}"


def locate_play(
    samples: list[Reading],
    *,
    set_number: int,
    score_for: int,
    score_against: int,
    team_side: str,
    duration: float,
    hint_t: float | None = None,
) -> dict:
    usable = [row for row in samples if row.left is not None and row.right is not None]
    in_set = [row for row in usable if row.set_number in (None, set_number)]

    def is_score(row: Reading, us: int, them: int) -> bool:
        got_us, got_them = _side_scores(row, team_side)
        return got_us == us and got_them == them and (row.set_number in (None, set_number))

    exact = [row for row in in_set if is_score(row, score_for, score_against)]
    if exact:
        chosen = _pick(exact, hint_t if len(exact) > 1 else None)
        # A unique exact score is the scoreboard's answer. The hint only
        # breaks ties, it does not override a single clear reading.
        if len({(row.t) for row in exact}) >= 1:
            runs = _first_of_runs(exact)
            chosen = _pick(runs, hint_t if len(runs) > 1 else None)
        window = window_around_score(chosen.t, duration)
        return {
            "status": "ready",
            "matchKind": "exact",
            "matchNote": f"Set {set_number}, {_fmt(score_for, score_against)} first shows at {_clock(chosen.t)}.",
            "matchedSet": set_number,
            "matchedFor": score_for,
            "matchedAgainst": score_against,
            "scoreAt": chosen.t,
            **window,
        }

    if score_for != score_against:
        swapped = [row for row in in_set if is_score(row, score_against, score_for)]
        if swapped:
            chosen = _pick(_first_of_runs(swapped), hint_t)
            window = window_around_score(chosen.t, duration)
            return {
                "status": "suggested",
                "matchKind": "swapped",
                "matchNote": (
                    f"{_fmt(score_for, score_against)} never shows on the scoreboard. "
                    f"{_fmt(score_against, score_for)} does — the two scores look reversed. "
                    f"Closest match is set {set_number}, {_fmt(score_against, score_for)} at {_clock(chosen.t)}."
                ),
                "matchedSet": set_number,
                "matchedFor": score_against,
                "matchedAgainst": score_for,
                "scoreAt": chosen.t,
                **window,
            }

    pool = in_set or usable
    if pool:
        def distance(row: Reading) -> int:
            us, them = _side_scores(row, team_side)
            return abs(us - score_for) + abs(them - score_against)

        ranked = sorted(pool, key=lambda row: (distance(row), abs(row.t - hint_t) if hint_t is not None else row.t))
        best = ranked[0]
        us, them = _side_scores(best, team_side)
        window = window_around_score(best.t, duration)
        return {
            "status": "suggested",
            "matchKind": "closest",
            "matchNote": (
                f"Set {set_number}, {_fmt(score_for, score_against)} never shows on the scoreboard. "
                f"Closest match is set {best.set_number or set_number}, {_fmt(us, them)} at {_clock(best.t)}."
            ),
            "matchedSet": best.set_number or set_number,
            "matchedFor": us,
            "matchedAgainst": them,
            "scoreAt": best.t,
            **window,
        }

    if hint_t is not None:
        window = window_around_action(hint_t, duration)
        return {
            "status": "ready",
            "matchKind": "anchor",
            "matchNote": (
                "The scoreboard didn't show this score. "
                f"Placed at {_clock(hint_t)} from the play you marked and the time between your notes. "
                "Nudge the edges if the contact is early or late."
            ),
            "matchedSet": set_number,
            "matchedFor": score_for,
            "matchedAgainst": score_against,
            "scoreAt": None,
            **window,
        }

    return {
        "status": "failed",
        "matchKind": None,
        "matchNote": None,
        "error": (
            f"Set {set_number}, {_fmt(score_for, score_against)} isn't on the scoreboard. "
            "Mark one play you can see in the video and Pancake will place the others from the time between your notes."
        ),
    }


def _first_of_runs(rows: list[Reading]) -> list[Reading]:
    ordered = sorted(rows, key=lambda row: row.t)
    runs = [ordered[0]]
    for row in ordered[1:]:
        if row.t - runs[-1].t > 2.5:
            runs.append(row)
    return runs


def _clock(seconds: float) -> str:
    total = max(0, int(round(seconds)))
    return f"{total // 60}:{total % 60:02d}"


def hint_seconds(clip: dict, anchor: dict | None) -> float | None:
    """Relative wall-clock spacing. Constant tap delay cancels out."""
    if clip.get("isAnchor") and clip.get("anchorVideoSec") is not None:
        return float(clip["anchorVideoSec"])
    if not anchor or anchor.get("anchorVideoSec") is None:
        return None
    try:
        from datetime import datetime

        wall = datetime.fromisoformat(clip["wallClock"].replace("Z", "+00:00"))
        origin = datetime.fromisoformat(anchor["wallClock"].replace("Z", "+00:00"))
    except (KeyError, ValueError):
        return None
    return float(anchor["anchorVideoSec"]) + (wall - origin).total_seconds()
