"""Poll the web app until stopped. `--drain` exits when the queue is empty."""
import sys
import time
import traceback

from worker.api import Api
from worker.envfile import load_env
from worker.jobs import Cancelled, run_job


def main() -> None:
    load_env()
    drain = "--drain" in sys.argv
    once = "--once" in sys.argv
    api = Api()
    print(f"Pancake worker {api.worker_id} polling {api.base}", flush=True)
    idle = 2
    while True:
        try:
            job = api.claim()
        except Exception as exc:  # noqa: BLE001
            print(f"claim failed: {exc}", flush=True)
            if drain or once:
                raise
            time.sleep(min(idle, 30))
            idle = min(idle * 2, 30)
            continue
        if not job:
            if drain or once:
                print("queue empty", flush=True)
                return
            time.sleep(idle)
            idle = min(idle + 1, 15)
            continue
        idle = 2
        print(f"claimed {job['type']} {job['id']} game={job.get('gameId')} clip={job.get('clipId')}", flush=True)
        try:
            run_job(api, job)
        except Cancelled:
            print(f"cancelled {job['id']}", flush=True)
        except Exception as exc:  # noqa: BLE001
            traceback.print_exc()
            try:
                api.fail(job["id"], str(exc))
            except Exception as fail_exc:  # noqa: BLE001
                print(f"could not report failure: {fail_exc}", flush=True)
        if once:
            return


if __name__ == "__main__":
    main()
