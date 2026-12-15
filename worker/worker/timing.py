"""Clip windows for a rally that starts at a logged score.

The parent logs the score showing at the serve. The clip starts when that
score first appears and ends about a second after the point that ends the rally.
"""

SCOREBOARD_LAG = 2.0
PRE_ACTION = 1.5
POST_RESULT = 1.0


def window_around_score(score_at: float, duration: float, point_at: float | None = None) -> dict:
    start = max(0.0, score_at)
    point = start if point_at is None else max(start, point_at)
    end = min(duration, point + POST_RESULT)
    if end <= start:
        end = min(duration, start + 1.0)
    context_start = max(0.0, start - 2.0)
    context_end = min(duration, end + 1.0)
    return {
        "actionAt": round(point, 3),
        "startSec": round(start, 3),
        "endSec": round(end, 3),
        "contextStart": round(context_start, 3),
        "contextEnd": round(max(context_end, end), 3),
    }


def window_around_action(action_at: float, duration: float) -> dict:
    """Used when a parent anchors a play on the video instead of the scoreboard."""
    start = max(0.0, action_at - PRE_ACTION)
    end = min(duration, action_at + SCOREBOARD_LAG + POST_RESULT)
    if end <= start:
        end = min(duration, start + 2.5)
    context_start = max(0.0, action_at - 10.0)
    context_end = min(duration, action_at + 6.0)
    return {
        "actionAt": round(action_at, 3),
        "startSec": round(start, 3),
        "endSec": round(end, 3),
        "contextStart": round(context_start, 3),
        "contextEnd": round(max(context_end, end), 3),
    }
