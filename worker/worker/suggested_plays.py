"""Hook for later automatic suggestions.

v1 is clip-on-request: a parent logs the set and score, and the worker finds
that moment on the scoreboard. Automatic player tracking was tried on a real
game and found 1 of 5 plays, so it is not in this path.

The MIT film room at https://github.com/ishan0102/volleyball can later feed
candidates through `suggest`. Those candidates must stay suggestions a person
confirms. Do not send frames to an outside model, and do not use faces.
"""
from __future__ import annotations


def suggest(game_id: str) -> list[dict]:
    return []
