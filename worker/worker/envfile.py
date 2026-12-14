"""Load a .env file without overriding variables already set in the process."""
from pathlib import Path


def load_env() -> None:
    import os

    root = Path(__file__).resolve().parents[2]
    for path in (root / ".env", root / "web" / ".env"):
        if not path.exists():
            continue
        for line in path.read_text().splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
