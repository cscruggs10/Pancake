"""9:16 vertical from the attached wide-crop scripts.

Crop about 810 source pixels of width (scaled if the file isn't 1080p),
following keyframe x positions. The crop sits on a lightened blurred copy
of the frame. A solid bottom band holds one clean scoreboard strip, so the
original scoreboard is not also visible in the action window.

Optional HD pass uses Real-ESRGAN realesr-general-x4v3 locally, same network
as the working upscale script. Weights are downloaded by setup_models.py.
"""
from __future__ import annotations

import os
import subprocess

import cv2
import numpy as np

CROP_W_1080 = 810
BAND_H = 300
MAXSTEP_1080 = 6.0


def _interp(t: float, keyframes: list[dict], fallback: float) -> float:
    if not keyframes:
        return fallback
    ordered = sorted(keyframes, key=lambda item: float(item["t"]))
    times = [float(item["t"]) for item in ordered]
    xs = [float(item["x"]) for item in ordered]
    return float(np.interp(t, times, xs))


def render_vertical(
    src: str,
    dest: str,
    start: float,
    end: float,
    keyframes: list[dict] | None,
    scoreboard: dict | None,
    *,
    upscale: bool = False,
    progress=None,
    score_strip: bool = True,
    caption: str | None = None,
) -> None:
    cap = cv2.VideoCapture(src)
    if not cap.isOpened():
        raise RuntimeError(f"could not open {src}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    scale = src_w / 1920.0
    crop_w = max(32, int(round(CROP_W_1080 * scale)))
    crop_w -= crop_w % 2
    maxstep = MAXSTEP_1080 * scale
    sb = scoreboard or {"x": 0, "y": int(src_h * 0.86), "w": src_w, "h": int(src_h * 0.08)}
    top = max(32, min(src_h - 2, int(sb["y"])))
    f0 = max(0, int(round(start * fps)))
    n = max(1, int(round(end * fps)) - f0)
    cap.set(cv2.CAP_PROP_POS_FRAMES, f0)

    play_h = int(round(top * 1080 / crop_w))
    play_h = min(1920 - BAND_H - 40, max(640, play_h))
    play_h -= play_h % 2
    y0 = max(0, (1920 - BAND_H - play_h) // 2)
    band0 = 1920 - BAND_H

    sr = _load_sr() if upscale else None
    command = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1080x1920", "-r", str(fps), "-i", "-",
        "-ss", f"{start:.3f}", "-t", f"{max(0.2, end - start):.3f}", "-i", src,
        "-map", "0:v", "-map", "1:a?",
        "-vf", "unsharp=5:5:0.6:5:5:0.0",
        "-c:v", "libx264", "-preset", "fast", "-crf", "18",
        "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart",
        dest,
    ]
    proc = subprocess.Popen(command, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    prev = None
    center_fallback = src_w / 2
    for i in range(n):
        ok, frame = cap.read()
        if not ok:
            break
        t = (f0 + i) / fps
        center = _interp(t, keyframes or [], center_fallback)
        if prev is not None:
            center = prev + float(np.clip(center - prev, -maxstep, maxstep))
        prev = center
        xi = int(round(np.clip(center - crop_w / 2, 0, src_w - crop_w)))
        crop = frame[:top, xi : xi + crop_w]
        bg = cv2.resize(frame, (int(1920 * 1920 / 1080), 1920), interpolation=cv2.INTER_LINEAR)
        bx = (bg.shape[1] - 1080) // 2
        bg = bg[:, bx : bx + 1080]
        bg = cv2.GaussianBlur(bg, (0, 0), 28)
        # Lighten the blur so the action window reads as the subject.
        bg = cv2.addWeighted(bg, 0.42, np.full_like(bg, 255), 0.58, 0)
        out = bg
        if sr is not None:
            up = sr(crop)
            play = cv2.resize(up, (1080, play_h), interpolation=cv2.INTER_AREA)
        else:
            play = cv2.resize(crop, (1080, play_h), interpolation=cv2.INTER_LANCZOS4)
        out[y0 : y0 + play_h] = play
        cv2.line(out, (0, y0), (1080, y0), (255, 255, 255), 2)
        out[band0:, :] = (16, 22, 18)
        cv2.line(out, (0, band0), (1080, band0), (255, 255, 255), 2)
        if score_strip:
            sx, sy, sw, sh = int(sb["x"]), int(sb["y"]), int(sb["w"]), int(sb["h"])
            sx = int(np.clip(sx, 0, src_w - 2))
            sy = int(np.clip(sy, 0, src_h - 2))
            sw = int(np.clip(sw, 2, src_w - sx))
            sh = int(np.clip(sh, 2, src_h - sy))
            strip = frame[sy : sy + sh, sx : sx + sw]
            strip_w = min(1000, 1080 - 40)
            strip_h = max(2, int(round(strip.shape[0] * strip_w / max(1, strip.shape[1]))))
            if strip_h > BAND_H - 24:
                strip_h = BAND_H - 24
                strip_w = max(2, int(round(strip.shape[1] * strip_h / max(1, strip.shape[0]))))
            strip_s = cv2.resize(strip, (strip_w, strip_h), interpolation=cv2.INTER_AREA)
            py = band0 + (BAND_H - strip_h) // 2
            px = (1080 - strip_w) // 2
            out[py : py + strip_h, px : px + strip_w] = strip_s
        if caption:
            cv2.putText(out, caption[:48], (48, 1880 if score_strip else 1840), cv2.FONT_HERSHEY_DUPLEX, 1.1, (255, 255, 255), 2, cv2.LINE_AA)
        proc.stdin.write(out.tobytes())
        if progress and i % 5 == 0:
            progress(i + 1, n)
    proc.stdin.close()
    code = proc.wait()
    cap.release()
    if code != 0:
        raise RuntimeError(f"ffmpeg vertical encode exited {code}")
    if progress:
        progress(n, n)


def _load_sr():
    import torch
    import torch.nn as nn
    import torch.nn.functional as F

    model_path = os.environ.get("REALESRGAN_MODEL", "")
    if not model_path or not os.path.exists(model_path):
        raise RuntimeError(
            "HD upscale needs the local Real-ESRGAN weights. "
            "On the worker machine run: python worker/setup_models.py"
        )
    torch.set_num_threads(os.cpu_count() or 2)

    class SRVGGNetCompact(nn.Module):
        """Compact VGG-style x4 net used by realesr-general-x4v3 (Real-ESRGAN, BSD)."""

        def __init__(self, nf=64, nc=32, up=4):
            super().__init__()
            self.up = up
            layers = [nn.Conv2d(3, nf, 3, 1, 1), nn.PReLU(num_parameters=nf)]
            for _ in range(nc):
                layers += [nn.Conv2d(nf, nf, 3, 1, 1), nn.PReLU(num_parameters=nf)]
            layers.append(nn.Conv2d(nf, 3 * up * up, 3, 1, 1))
            self.body = nn.ModuleList(layers)

        def forward(self, x):
            out = x
            for layer in self.body:
                out = layer(out)
            return F.pixel_shuffle(out, self.up) + F.interpolate(x, scale_factor=self.up, mode="nearest")

    net = SRVGGNetCompact()
    state = torch.load(model_path, map_location="cpu", weights_only=False)
    net.load_state_dict(state["params"] if isinstance(state, dict) and "params" in state else state)
    net.eval()

    @torch.inference_mode()
    def sr(bgr: np.ndarray) -> np.ndarray:
        tensor = torch.from_numpy(bgr[:, :, ::-1].copy()).permute(2, 0, 1).float().div(255).unsqueeze(0)
        y = net(tensor).clamp(0, 1).squeeze(0).permute(1, 2, 0).mul(255).round().byte().numpy()
        return np.ascontiguousarray(y[:, :, ::-1])

    return sr
