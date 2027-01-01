import os
import socket
import threading
import time

import worker.api as api_mod
from worker.api import Api, ApiTimeout, transfer_deadline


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
            except (TimeoutError, OSError):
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
    monkeypatch.setattr(api_mod, "UPLOAD_TRIES", 1)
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


def test_transfer_deadline_scales_with_size_and_caps():
    assert transfer_deadline(0) == 60
    assert transfer_deadline(2_000_000) == 62
    assert transfer_deadline(50_000_000_000) == 10 * 60


def test_hung_presigned_put_returns_before_the_socket_would(monkeypatch, tmp_path):
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

    silent, stop, held = _silent_server()
    put_port = silent.getsockname()[1]

    class InitHandler(BaseHTTPRequestHandler):
        def do_POST(self):
            body = f'{{"key":"k","uploadUrl":"http://127.0.0.1:{put_port}/put"}}'.encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_args):
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), InitHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    clip = tmp_path / "clip.mp4"
    clip.write_bytes(b"clip-bytes")
    monkeypatch.setattr(api_mod, "UPLOAD_TRIES", 1)
    monkeypatch.setattr(api_mod, "API_TRIES", 1)
    monkeypatch.setattr(api_mod, "API_DEADLINE", 2)
    monkeypatch.setattr(api_mod, "transfer_deadline", lambda _size: 2)
    os.environ["WORKER_API_BASE"] = f"http://127.0.0.1:{server.server_address[1]}"
    os.environ["WORKER_TOKEN"] = "test-token"
    api = Api()
    started = time.monotonic()
    try:
        api.upload(str(clip), "family/game/clip.mp4", "video/mp4")
        raise AssertionError("hung put returned a result")
    except ApiTimeout:
        pass
    finally:
        server.shutdown()
        stop.set()
        silent.close()
        for conn in held:
            conn.close()
    assert time.monotonic() - started < 8


def test_deadline_helper_does_not_wait_for_a_stuck_thread():
    api = Api.__new__(Api)
    api.token = "t"

    def hang():
        time.sleep(20)

    started = time.monotonic()
    try:
        api._call(hang, deadline=1, label="hang")
        raise AssertionError("deadline did not fire")
    except ApiTimeout:
        pass
    assert time.monotonic() - started < 5
