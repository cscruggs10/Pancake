import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))

from worker import jobs


def test_release_removes_only_that_game(tmp_path, monkeypatch):
    cache = tmp_path / "cache"
    monkeypatch.setattr(jobs, "CACHE", cache)
    keep = cache / "other" / "original.mp4"
    keep.parent.mkdir(parents=True)
    keep.write_bytes(b"keep")
    gone = cache / "game-1" / "original.mp4"
    gone.parent.mkdir(parents=True)
    gone.write_bytes(b"full")
    assert jobs.release_game("game-1") is True
    assert not gone.exists()
    assert keep.read_bytes() == b"keep"
    assert jobs.release_game("missing") is False


def test_get_source_uses_cache_and_remembers_a_link(tmp_path, monkeypatch):
    cache = tmp_path / "cache"
    monkeypatch.setattr(jobs, "CACHE", cache)
    cached = cache / "game-2" / "original.mp4"
    cached.parent.mkdir(parents=True)
    cached.write_bytes(b"video")
    dest = tmp_path / "work" / "original.mp4"
    dest.parent.mkdir()

    class Api:
        def download(self, *_args):
            raise AssertionError("cache hit should not download")

    jobs.get_source(Api(), {"gameId": "game-2", "payload": {}}, dest)
    assert dest.is_symlink()
    assert dest.read_bytes() == b"video"

    calls = {}

    def fake_ytdlp(url, path, *_args):
        calls["url"] = url
        path.write_bytes(b"fresh")

    monkeypatch.setattr(jobs, "_ytdlp", fake_ytdlp)
    dest2 = tmp_path / "work2" / "original.mp4"
    dest2.parent.mkdir()
    jobs.get_source(Api(), {"gameId": "game-3", "payload": {}, "sourceUrl": "https://youtu.be/abc"}, dest2)
    assert calls["url"] == "https://youtu.be/abc"
    assert json.loads((cache / "sources.json").read_text())["game-3"] == "https://youtu.be/abc"
    assert dest2.read_bytes() == b"fresh"
