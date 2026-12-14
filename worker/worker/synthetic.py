"""Build a public-domain-style test recording with a fake scoreboard. No real games."""
from __future__ import annotations

import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def scoreboard_image(set_number: int, left: int, right: int, size=(420, 70)) -> np.ndarray:
    image = Image.new("RGB", size, (8, 12, 10))
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(FONT, 36)
    small = ImageFont.truetype(FONT, 28)
    draw.text((14, 16), f"SET {set_number}", font=small, fill=(255, 255, 255))
    draw.text((176, 12), str(left), font=font, fill=(255, 255, 255))
    draw.text((236, 14), "-", font=font, fill=(220, 220, 220))
    draw.text((286, 12), str(right), font=font, fill=(255, 255, 255))
    return np.asarray(image)


def make_test_video(path: str, fps: int = 10) -> dict:
    """24 seconds, 1080p. Scores change at 6s, 12s, and 18s. Includes a tone so clips have audio."""
    width, height = 1920, 1080
    periods = [
        (0.0, 6.0, 1, 4, 3),
        (6.0, 12.0, 1, 5, 3),
        (12.0, 18.0, 1, 5, 4),
        (18.0, 24.0, 1, 6, 4),
    ]
    box = {"x": 750, "y": 935, "w": 420, "h": 70}
    duration = 24.0
    frames = int(duration * fps)
    base = np.zeros((height, width, 3), dtype=np.uint8)
    base[:, :] = (47, 107, 69)
    base[160:168, 200:1720] = (236, 232, 220)
    base[900:908, 200:1720] = (236, 232, 220)
    base[160:908, 940:948] = (236, 232, 220)
    boards = {
        (set_number, left, right): scoreboard_image(set_number, left, right)
        for _, _, set_number, left, right in periods
    }
    command = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(fps), "-i", "-",
        "-f", "lavfi", "-i", f"sine=frequency=440:sample_rate=48000:duration={duration}",
        "-map", "0:v", "-map", "1:a",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
        "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
        path,
    ]
    proc = subprocess.Popen(command, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    x, y, w, h = box["x"], box["y"], box["w"], box["h"]
    for index in range(frames):
        t = index / fps
        frame = base.copy()
        cx = 480 + int((index % (fps * 4)) / (fps * 4) * 700)
        cy = 520
        yy, xx = np.ogrid[:height, :width]
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 <= 46 ** 2
        frame[mask] = (248, 244, 236)
        period = periods[-1]
        for start, end, set_number, left, right in periods:
            if start <= t < end:
                period = (start, end, set_number, left, right)
                break
        board = boards[(period[2], period[3], period[4])]
        frame[y : y + h, x : x + w] = board
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg exited {code}")
    return {"path": path, "fps": fps, "duration": duration, "box": box, "periods": periods}
