"""Pull jobs from the Pancake web app. The worker never opens the database."""
from __future__ import annotations

import os

import requests


class Api:
    def __init__(self) -> None:
        self.base = os.environ["WORKER_API_BASE"].rstrip("/")
        self.token = os.environ["WORKER_TOKEN"]
        self.worker_id = os.environ.get("WORKER_ID", "worker")
        self.session = requests.Session()
        self.session.headers["Authorization"] = f"Bearer {self.token}"

    def claim(self) -> dict | None:
        response = self.session.post(
            f"{self.base}/api/worker/jobs/claim",
            json={"workerId": self.worker_id},
            timeout=60,
        )
        response.raise_for_status()
        return response.json().get("job")

    def progress(self, job_id: str, progress: int, message: str) -> bool:
        response = self.session.post(
            f"{self.base}/api/worker/jobs/{job_id}/progress",
            json={"progress": progress, "message": message},
            timeout=60,
        )
        response.raise_for_status()
        return bool(response.json().get("cancel"))

    def complete(self, job_id: str, result: dict) -> None:
        response = self.session.post(
            f"{self.base}/api/worker/jobs/{job_id}/complete",
            json={"result": result},
            timeout=120,
        )
        response.raise_for_status()

    def fail(self, job_id: str, error: str) -> None:
        response = self.session.post(
            f"{self.base}/api/worker/jobs/{job_id}/fail",
            json={"error": error[:4000]},
            timeout=60,
        )
        response.raise_for_status()

    def bundle(self, game_id: str) -> dict:
        response = self.session.get(f"{self.base}/api/worker/games/{game_id}/bundle", timeout=60)
        response.raise_for_status()
        return response.json()

    def download(self, url: str, dest: str) -> None:
        # Presigned S3 URLs must not receive the worker bearer token.
        response = requests.get(url, stream=True, timeout=600)
        response.raise_for_status()
        with open(dest, "wb") as handle:
            for chunk in response.iter_content(1024 * 1024):
                if chunk:
                    handle.write(chunk)

    def upload(self, path: str, key: str, content_type: str) -> str:
        init = self.session.post(
            f"{self.base}/api/worker/uploads/init",
            json={"key": key, "contentType": content_type},
            timeout=60,
        )
        init.raise_for_status()
        payload = init.json()
        with open(path, "rb") as handle:
            put = requests.put(
                payload["uploadUrl"],
                data=handle,
                headers={"Content-Type": content_type},
                timeout=3600,
            )
        put.raise_for_status()
        return payload["key"]
