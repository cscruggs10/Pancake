"""Pull jobs from the Pancake web app. The worker never opens the database."""
from __future__ import annotations

import os
import threading
import time

import requests

# JSON calls to Pancake. A hung socket must not sit past the wall clock.
API_CONNECT = 8
API_READ = 20
API_DEADLINE = 25
API_TRIES = 3

# File transfers can be slow and still healthy. The wall clock is the backstop
# when a read timeout does not fire.
FILE_READ = 60
DOWNLOAD_DEADLINE = 20 * 60
UPLOAD_TRIES = 3
UPLOAD_CAP = 10 * 60
UPLOAD_FLOOR = 60


class ApiTimeout(RuntimeError):
    """The call did not finish before its deadline."""


def transfer_deadline(size: int, *, floor: float = UPLOAD_FLOOR, cap: float = UPLOAD_CAP, bytes_per_sec: float = 1_000_000) -> float:
    """Overall seconds allowed for one file transfer: floor + size at bytes_per_sec, capped."""
    scaled = floor + max(0, size) / max(1.0, bytes_per_sec)
    return min(cap, max(floor, scaled))


class Api:
    def __init__(self) -> None:
        self.base = os.environ["WORKER_API_BASE"].rstrip("/")
        self.token = os.environ["WORKER_TOKEN"]
        self.worker_id = os.environ.get("WORKER_ID", "worker")

    def _session(self) -> requests.Session:
        session = requests.Session()
        session.headers["Authorization"] = f"Bearer {self.token}"
        session.headers["Connection"] = "close"
        return session

    def claim(self) -> dict | None:
        response = self._api("POST", "/api/worker/jobs/claim", json={"workerId": self.worker_id})
        return response.json().get("job")

    def progress(self, job_id: str, progress: int, message: str) -> bool:
        response = self._api(
            "POST",
            f"/api/worker/jobs/{job_id}/progress",
            json={"progress": progress, "message": message},
        )
        return bool(response.json().get("cancel"))

    def complete(self, job_id: str, result: dict) -> None:
        self._api("POST", f"/api/worker/jobs/{job_id}/complete", json={"result": result}, deadline=40)

    def fail(self, job_id: str, error: str) -> None:
        self._api("POST", f"/api/worker/jobs/{job_id}/fail", json={"error": error[:4000]})

    def bundle(self, game_id: str) -> dict:
        response = self._api("GET", f"/api/worker/games/{game_id}/bundle")
        return response.json()

    def download(self, url: str, dest: str) -> None:
        # Presigned S3 URLs must not receive the worker bearer token.
        last: Exception | None = None
        started = time.monotonic()
        for attempt in range(UPLOAD_TRIES):
            remaining = DOWNLOAD_DEADLINE - (time.monotonic() - started)
            if remaining <= 1:
                break
            holder: dict = {}

            def run() -> None:
                session = requests.Session()
                holder["session"] = session
                response = session.get(url, stream=True, timeout=(API_CONNECT, FILE_READ), headers={"Connection": "close"})
                holder["response"] = response
                response.raise_for_status()
                with open(dest, "wb") as handle:
                    for chunk in response.iter_content(1024 * 1024):
                        if chunk:
                            handle.write(chunk)
                session.close()

            try:
                self._call(run, deadline=remaining, label="download", holder=holder)
                return
            except (ApiTimeout, requests.RequestException, OSError) as exc:
                last = exc
                if attempt + 1 == UPLOAD_TRIES:
                    break
                time.sleep(min(8, 2**attempt))
        raise ApiTimeout(f"download failed after {UPLOAD_TRIES} tries: {last}")

    def upload(self, path: str, key: str, content_type: str) -> str:
        size = os.path.getsize(path)
        budget = transfer_deadline(size)
        started = time.monotonic()
        last: Exception | None = None
        for attempt in range(UPLOAD_TRIES):
            remaining = budget - (time.monotonic() - started)
            if remaining <= 1:
                break
            try:
                init = self._api(
                    "POST",
                    "/api/worker/uploads/init",
                    json={"key": key, "contentType": content_type},
                    deadline=min(API_DEADLINE, remaining),
                )
                payload = init.json()
                remaining = budget - (time.monotonic() - started)
                if remaining <= 1:
                    break
                self._put_file(path, payload["uploadUrl"], content_type, remaining)
                return payload["key"]
            except (ApiTimeout, requests.RequestException, OSError, KeyError, ValueError) as exc:
                last = exc
                if attempt + 1 == UPLOAD_TRIES:
                    break
                time.sleep(min(8, 2**attempt))
        raise ApiTimeout(f"upload of {key} failed after {UPLOAD_TRIES} tries: {last}")

    def _put_file(self, path: str, upload_url: str, content_type: str, deadline: float) -> None:
        holder: dict = {}

        def run() -> None:
            session = requests.Session()
            holder["session"] = session
            with open(path, "rb") as handle:
                put = session.put(
                    upload_url,
                    data=handle,
                    headers={"Content-Type": content_type, "Connection": "close"},
                    timeout=(API_CONNECT, FILE_READ),
                )
            holder["response"] = put
            put.raise_for_status()
            session.close()

        self._call(run, deadline=deadline, label="upload", holder=holder)

    def _api(self, method: str, path: str, *, deadline: float = API_DEADLINE, **kwargs) -> requests.Response:
        url = f"{self.base}{path}"
        last: Exception | None = None
        for attempt in range(API_TRIES):
            holder: dict = {}

            def run() -> None:
                session = self._session()
                holder["session"] = session
                response = session.request(
                    method,
                    url,
                    timeout=(API_CONNECT, API_READ),
                    **kwargs,
                )
                holder["response"] = response
                return response

            try:
                response = self._call(run, deadline=deadline, label=path, holder=holder)
                if response.status_code >= 500 or response.status_code == 429:
                    raise requests.HTTPError(f"{response.status_code} from {path}", response=response)
                response.raise_for_status()
                return response
            except (ApiTimeout, requests.RequestException) as exc:
                last = exc
                if attempt + 1 == API_TRIES:
                    break
                time.sleep(min(8, 2**attempt))
        raise ApiTimeout(f"{method} {path} failed after {API_TRIES} tries: {last}")

    def _call(self, fn, *, deadline: float, label: str, holder: dict | None = None):
        box: dict = {}

        def run() -> None:
            try:
                box["value"] = fn()
            except Exception as exc:  # noqa: BLE001
                box["error"] = exc

        thread = threading.Thread(target=run, daemon=True)
        thread.start()
        thread.join(max(0.1, deadline))
        if thread.is_alive():
            held = holder or {}
            for key in ("response", "session"):
                item = held.get(key)
                if item is not None:
                    try:
                        item.close()
                    except Exception:
                        pass
            thread.join(2)
            raise ApiTimeout(f"{label} passed its {deadline:.0f}s deadline")
        if "error" in box:
            raise box["error"]
        return box.get("value")
