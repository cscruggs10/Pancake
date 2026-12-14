"""Clip windows around a scoreboard change or a logged action.

The point that produced a score ends just before that score appears. We treat
the swing as about SCOREBOARD_LAG seconds before the flip, then keep
PRE_ACTION seconds of approach and POST_RESULT seconds after the new score.
"""

SCOREBOARD_LAG = 2.0
PRE_ACTION = 1.5
POST_RESULT = 1.0


def window_around_score(score_at: float, duration: float) -> dict:
    action_at = max(0.0, score_at - SCOREBOARD_LAG)
    start = max(0.0, action_at - PRE_ACTION)
    end = min(duration, score_at + POST_RESULT)
    if end <= start:
        end = min(duration, start + 2.5)
    context_start = max(0.0, score_at - 12.0)
    context_end = min(duration, score_at + 2.5)
    return {
        "actionAt": round(action_at, 3),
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
