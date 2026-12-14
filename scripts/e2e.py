#!/usr/bin/env python3
"""End-to-end check against a running Pancake server. Uses a synthetic scoreboard, never real film."""
import json
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "worker"))
from worker.synthetic import make_test_video  # noqa: E402

BASE = "http://localhost:3000"


def sign_in(session: requests.Session, email: str, name: str, family: str = "") -> None:
    sent = session.post(f"{BASE}/api/auth/code", json={"email": email, "purpose": "signup"}, timeout=30)
    sent.raise_for_status()
    code = sent.json().get("devCode")
    if not code:
        raise SystemExit("No devCode. Run the server without RESEND_API_KEY so local sign-in can read the code.")
    verified = session.post(f"{BASE}/api/auth/verify", json={"email": email, "code": code}, timeout=30)
    verified.raise_for_status()
    named = session.post(f"{BASE}/api/account/name", json={"name": name}, timeout=30)
    named.raise_for_status()
    if family:
        renamed = session.patch(f"{BASE}/api/family", json={"name": family}, timeout=30)
        renamed.raise_for_status()


def main() -> None:
    folder = Path(tempfile.mkdtemp(prefix="pancake-e2e-"))
    video = folder / "game.mp4"
    make_test_video(str(video), fps=8)
    print("video", video, video.stat().st_size)

    session = requests.Session()
    email = "alex.parent@example.com"
    sign_in(session, email, "Alex Parent", "Alex family")

    player = session.post(
        f"{BASE}/api/players",
        json={
            "name": "Alex",
            "jerseyNumber": 9,
            "uniformColor": "white",
            "position": "Opposite",
            "instagramUrl": "https://instagram.com/example",
        },
        timeout=30,
    )
    player.raise_for_status()
    player_id = player.json()["player"]["id"]

    game = session.post(
        f"{BASE}/api/games",
        json={
            "playerId": player_id,
            "teamName": "Memphis",
            "opponent": "Practice squad",
            "gameDate": "2026-12-14",
            "jerseyNumber": 9,
            "uniformColor": "white",
            "teamSide": "left",
        },
        timeout=30,
    )
    game.raise_for_status()
    game_id = game.json()["game"]["id"]
    assert game.json()["game"]["status"] == "logging"

    plays = session.post(
        f"{BASE}/api/games/{game_id}/plays",
        json={
            "plays": [
                play(uuid.uuid4().hex, 1, 5, 3, "kill", "2026-12-14T18:00:06+00:00"),
                play(uuid.uuid4().hex, 1, 5, 4, "dig", "2026-12-14T18:00:12+00:00"),
                play(uuid.uuid4().hex, 1, 8, 8, "serve_ace", "2026-12-14T18:00:20+00:00"),
            ]
        },
        timeout=30,
    )
    plays.raise_for_status()
    assert len(plays.json()["clips"]) == 3

    with video.open("rb") as handle:
        made = session.post(f"{BASE}/api/games/{game_id}/make-clips", files={"file": ("game.mp4", handle, "video/mp4")}, timeout=120)
    made.raise_for_status()
    assert made.json()["game"]["status"] == "submitted"
    print("queued ingest")

    drain()
    ready = session.get(f"{BASE}/api/games/{game_id}", timeout=30)
    ready.raise_for_status()
    body = ready.json()
    print("status", body["game"]["status"], body["game"].get("error"))
    assert body["game"]["status"] == "ready", body["game"]
    by_score = {(clip["scoreFor"], clip["scoreAgainst"]): clip for clip in body["clips"]}
    exact = by_score[(5, 3)]
    assert exact["matchKind"] == "exact", exact
    assert abs(exact["scoreAt"] - 6) <= 1.5, exact
    assert exact["status"] == "ready" and exact["rawUrl"]
    dig = by_score[(5, 4)]
    assert dig["matchKind"] == "exact" and dig["status"] == "ready"
    missed = by_score[(8, 8)]
    assert missed["status"] == "suggested" and missed["matchKind"] == "closest", missed
    assert "never shows" in missed["matchNote"] and "Closest" in missed["matchNote"]
    print("matched", exact["matchNote"])
    print("suggested", missed["matchNote"])

    nudged = session.post(
        f"{BASE}/api/clips/{exact['id']}",
        json={"action": "nudge", "startOffset": -10, "endOffset": 5},
        timeout=30,
    )
    nudged.raise_for_status()
    assert nudged.json()["startOffset"] == -10
    assert nudged.json()["endOffset"] == 5
    drain()
    refreshed = session.get(f"{BASE}/api/clips/{exact['id']}", timeout=30).json()["clip"]
    assert refreshed["startOffset"] == -10 and refreshed["endOffset"] == 5, refreshed
    assert refreshed["status"] == "ready" and refreshed["rawUrl"]

    approved = session.post(
        f"{BASE}/api/clips/{exact['id']}",
        json={"action": "review", "decision": "approved"},
        timeout=30,
    )
    approved.raise_for_status()
    vertical = session.post(
        f"{BASE}/api/clips/{exact['id']}",
        json={
            "action": "vertical",
            "upscale": False,
            "keyframes": [
                {"t": refreshed["startSec"], "x": 640, "preset": "left"},
                {"t": refreshed["endSec"], "x": 1280, "preset": "right"},
            ],
        },
        timeout=30,
    )
    vertical.raise_for_status()
    drain()
    final = session.get(f"{BASE}/api/clips/{exact['id']}", timeout=30).json()["clip"]
    output = next(item for item in final["outputs"] if item["kind"] == "vertical" and item["status"] == "ready")
    assert output["width"] == 1080 and output["height"] == 1920 and output["url"]
    raw_path = folder / "raw.mp4"
    vert_path = folder / "vertical.mp4"
    raw_path.write_bytes(session.get(final["rawUrl"], timeout=60).content)
    vert_path.write_bytes(session.get(output["url"], timeout=60).content)
    raw_meta = probe(raw_path)
    vert_meta = probe(vert_path)
    assert raw_meta["hasAudio"] and raw_meta["width"] == 1920
    assert vert_meta["width"] == 1080 and vert_meta["height"] == 1920 and vert_meta["hasAudio"]
    print("raw", raw_meta)
    print("vertical", vert_meta)

    other = requests.Session()
    sign_in(other, "other.parent@example.com", "Other Parent")
    hidden = other.get(f"{BASE}/api/games/{game_id}", timeout=30)
    assert hidden.status_code == 404, hidden.status_code
    print("family isolation ok")
    print("e2e passed")


def play(client_id, set_number, us, them, action, wall):
    return {
        "clientId": client_id,
        "setNumber": set_number,
        "scoreFor": us,
        "scoreAgainst": them,
        "actionLabel": action,
        "note": None,
        "wallClock": wall,
        "updatedAt": wall,
    }


def drain() -> None:
    subprocess.run(
        [sys.executable, "-m", "worker", "--drain"],
        cwd=str(ROOT),
        env={**dict(**{k: v for k, v in __import__("os").environ.items()}), "PYTHONPATH": str(ROOT / "worker")},
        check=True,
    )


def probe(path: Path) -> dict:
    raw = subprocess.check_output(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(path)]
    )
    data = json.loads(raw)
    video = next(stream for stream in data["streams"] if stream["codec_type"] == "video")
    audio = any(stream["codec_type"] == "audio" for stream in data["streams"])
    return {"width": video["width"], "height": video["height"], "hasAudio": audio, "duration": float(data["format"]["duration"])}


if __name__ == "__main__":
    main()
