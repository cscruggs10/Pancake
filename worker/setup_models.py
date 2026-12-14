#!/usr/bin/env python3
"""Download Real-ESRGAN weights onto the worker machine. Never commit the file."""
import os
import sys
import urllib.request
from pathlib import Path

URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth"
ROOT = Path(__file__).resolve().parents[1]
DEST = Path(os.environ.get("REALESRGAN_MODEL", ROOT / "models" / "realesr-general-x4v3.pth"))


def main() -> None:
    DEST.parent.mkdir(parents=True, exist_ok=True)
    if DEST.exists() and DEST.stat().st_size > 1_000_000:
        print(f"already present: {DEST}")
        return
    print(f"downloading {URL}")
    urllib.request.urlretrieve(URL, DEST)
    print(f"saved {DEST} ({DEST.stat().st_size} bytes)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        print(f"could not download weights: {exc}", file=sys.stderr)
        sys.exit(1)
