import os
import socket
import threading
import time

import worker.api as api_mod
from worker.api import Api, ApiTimeout


def _silent_server():
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    sock.listen(8)
    held = []
    stop = threading.Event()

    def serve():
        sock.settimeout(0.2)
        while not stop.is_set():
            try:
                conn, _addr = sock.accept()
            except TimeoutError:
                continue
            held.append(conn)

    thread = threading.Thread(target=serve, daemon=True)
    thread.start()
    return sock, stop, held


def test_hung_upload_init_returns_before_the_socket_would(monkeypatch):
    sock, stop, held = _silent_server()
    monkeypatch.setattr(api_mod, "API_DEADLINE", 1)
    monkeypatch.setattr(api_mod, "API_TRIES", 2)
    monkeypatch.setattr(api_mod, "API_READ", 1)
    os.environ["WORKER_API_BASE"] = f"http://127.0.0.1:{sock.getsockname()[1]}"
    os.environ["WORKER_TOKEN"] = "test-token"
    api = Api()
    started = time.monotonic()
    try:
        api.upload(__file__, "family/game/clip.mp4", "video/mp4")
        raise AssertionError("hung call returned a result")
    except ApiTimeout:
        pass
    finally:
        stop.set()
        sock.close()
        for conn in held:
            conn.close()
    elapsed = time.monotonic() - started
    assert elapsed < 12, elapsed


def test_deadline_helper_does_not_wait_for_a_stuck_thread():
    api = Api.__new__(Api)
    api.token = "t"
    api.session = api._session()

    def hang():
        time.sleep(20)

    started = time.monotonic()
    try:
        api._call(hang, deadline=1, label="hang")
        raise AssertionError("deadline did not fire")
    except ApiTimeout:
        pass
    assert time.monotonic() - started < 5
