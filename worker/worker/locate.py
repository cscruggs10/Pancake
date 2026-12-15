"""Find the rally that produced a logged score.

Scoreboard readings win. Wall-clock spacing is only a hint, and only after
someone marks one play on the video so the rest can be placed relative to it.
"""
from __future__ import annotations

from worker.scoreboard import Reading
from worker.timing import window_around_score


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


def _rally_point(start: float, us: int, them: int, in_set: list[Reading], team_side: str, duration: float) -> float:
    """When this rally's point lands: the next score, or the last time this score is up."""
    for row in sorted(in_set, key=lambda item: item.t):
        if row.t <= start + 0.2:
            continue
        if _side_scores(row, team_side) != (us, them):
            return min(duration, row.t)
    same = [row.t for row in in_set if row.t >= start and _side_scores(row, team_side) == (us, them)]
    return min(duration, max(same) if same else start)


def _pack(us: int, them: int, set_number: int, start: float, point: float, duration: float, status: str, kind: str, note: str) -> dict:
    """Start when this score first shows. End about 1s after the rally's point."""
    window = window_around_score(start, duration, point)
    return {
        "status": status,
        "matchKind": kind,
        "matchNote": note,
        "matchedSet": set_number,
        "matchedFor": us,
        "matchedAgainst": them,
        "scoreAt": round(start, 3),
        **window,
    }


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
    del hint_t  # kept so callers can still pass a hint; matching does not leave this set
    in_set = [row for row in samples if row.left is not None and row.right is not None and row.set_number == set_number]

    def missing() -> dict:
        message = f"Couldn't find set {set_number}, {score_for}-{score_against} yet"
        return {
            "status": "not_found",
            "matchKind": None,
            "matchNote": message,
            "error": message,
            "matchedSet": set_number,
            "matchedFor": None,
            "matchedAgainst": None,
            "scoreAt": None,
            "actionAt": None,
            "startSec": None,
            "endSec": None,
            "contextStart": None,
            "contextEnd": None,
        }

    def located(us: int, them: int):
        rows = [row for row in in_set if _side_scores(row, team_side) == (us, them)]
        if not rows:
            return None
        chosen = _pick(_first_of_runs(rows), None)
        start = chosen.t
        point = _rally_point(start, us, them, in_set, team_side, duration)
        return {"us": us, "them": them, "start": start, "point": point}

    if not in_set:
        return missing()

    entered = located(score_for, score_against)
    swapped = located(score_against, score_for) if score_for != score_against else None
    # Both orders in this set: use the order the parent typed.
    if entered:
        return _pack(
            score_for,
            score_against,
            set_number,
            entered["start"],
            entered["point"],
            duration,
            "ready",
            "exact",
            f"Set {set_number}, {_fmt(score_for, score_against)} starts at {_clock(entered['start'])}. The point is at {_clock(entered['point'])}.",
        )
    if swapped:
        return _pack(
            score_against,
            score_for,
            set_number,
            swapped["start"],
            swapped["point"],
            duration,
            "ready",
            "swapped",
            f"Set {set_number}, {score_for}-{score_against} matches the board at {_clock(swapped['start'])} with the sides swapped.",
        )
    return missing()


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
