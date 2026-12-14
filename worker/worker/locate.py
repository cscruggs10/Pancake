"""Find the rally that produced a logged score.

Scoreboard readings win. Wall-clock spacing is only a hint, and only after
someone marks one play on the video so the rest can be placed relative to it.
"""
from __future__ import annotations

from worker.scoreboard import Reading
from worker.timing import SCOREBOARD_LAG, window_around_action, window_around_score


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


# A serve-to-whistle rally is longer than a scoreboard flicker.
MIN_RALLY = 2.5


def _rally_end(start: float, us: int, them: int, in_set: list[Reading], team_side: str, duration: float) -> float:
    for row in sorted(in_set, key=lambda item: item.t):
        if row.t <= start + 0.2:
            continue
        if _side_scores(row, team_side) != (us, them):
            return min(duration, row.t)
    same = [row.t for row in in_set if row.t >= start and _side_scores(row, team_side) == (us, them)]
    return min(duration, (max(same) if same else start) + 1.0)


def _pack(us: int, them: int, set_number: int, start: float, end: float, duration: float, status: str, kind: str, note: str) -> dict:
    end = min(duration, max(start + 0.4, end))
    action_at = min(end, max(start, end - SCOREBOARD_LAG))
    return {
        "status": status,
        "matchKind": kind,
        "matchNote": note,
        "matchedSet": set_number,
        "matchedFor": us,
        "matchedAgainst": them,
        "scoreAt": round(start, 3),
        "actionAt": round(action_at, 3),
        "startSec": round(max(0.0, start), 3),
        "endSec": round(end, 3),
        "contextStart": round(max(0.0, start - 2.0), 3),
        "contextEnd": round(min(duration, end + 1.0), 3),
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
    usable = [row for row in samples if row.left is not None and row.right is not None]
    in_set = [row for row in usable if row.set_number in (None, set_number)]

    def is_score(row: Reading, us: int, them: int) -> bool:
        got_us, got_them = _side_scores(row, team_side)
        return got_us == us and got_them == them and (row.set_number in (None, set_number))

    def located(us: int, them: int):
        rows = [row for row in in_set if is_score(row, us, them)]
        if not rows:
            return None
        chosen = _pick(_first_of_runs(rows), hint_t if len(_first_of_runs(rows)) > 1 else None)
        start = chosen.t
        end = _rally_end(start, us, them, in_set, team_side, duration)
        return {"us": us, "them": them, "start": start, "end": end, "plausible": end - start >= MIN_RALLY}

    def previous():
        options = []
        if score_for > 0:
            options.append((score_for - 1, score_against))
        if score_against > 0:
            options.append((score_for, score_against - 1))
        found = [hit for pair in options if (hit := located(*pair))]
        if not found:
            return None
        return max(found, key=lambda hit: hit["start"])

    exact = located(score_for, score_against)
    if exact and exact["plausible"]:
        return _pack(
            score_for,
            score_against,
            set_number,
            exact["start"],
            exact["end"],
            duration,
            "ready",
            "exact",
            f"Set {set_number}, {_fmt(score_for, score_against)} is on the board from {_clock(exact['start'])} until {_clock(exact['end'])}.",
        )

    earlier = previous()
    if earlier and (exact is None or not exact["plausible"]):
        return _pack(
            earlier["us"],
            earlier["them"],
            set_number,
            earlier["start"],
            earlier["end"],
            duration,
            "suggested",
            "previous",
            f"Pancake also checked {_fmt(earlier['us'], earlier['them'])}, the point before. Did you mean that?",
        )

    if score_for != score_against:
        swapped = located(score_against, score_for)
        if swapped:
            return _pack(
                score_against,
                score_for,
                set_number,
                swapped["start"],
                swapped["end"],
                duration,
                "suggested",
                "swapped",
                (
                    f"{_fmt(score_for, score_against)} never shows on the scoreboard. "
                    f"{_fmt(score_against, score_for)} does — the two scores look reversed. "
                    f"Closest match is set {set_number}, {_fmt(score_against, score_for)} at {_clock(swapped['start'])}."
                ),
            )

    if exact:
        return _pack(
            score_for,
            score_against,
            set_number,
            exact["start"],
            exact["end"],
            duration,
            "ready",
            "exact",
            f"Set {set_number}, {_fmt(score_for, score_against)} only stays up for a moment, from {_clock(exact['start'])}.",
        )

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
