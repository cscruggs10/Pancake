"""Read a volleyball scoreboard crop with local OCR. No frames leave the machine."""
from __future__ import annotations

import re
from dataclasses import dataclass

import cv2
import numpy as np

_OCR = None


def get_ocr():
    global _OCR
    if _OCR is None:
        from rapidocr_onnxruntime import RapidOCR

        _OCR = RapidOCR()
    return _OCR


@dataclass
class Reading:
    t: float
    set_number: int | None
    left: int | None
    right: int | None
    raw: str


def _window_score(gray: np.ndarray, x: int, y: int, w: int, h: int) -> float:
    height, width = gray.shape[:2]
    if x < 0 or y < 0 or x + w > width or y + h > height or w < 20 or h < 16:
        return -1.0
    roi = gray[y : y + h, x : x + w]
    std = float(roi.std())
    mean = float(roi.mean())
    # Digits on a dark strip: low average brightness, high spread.
    if mean > 140:
        return std * 0.25
    return std * (1.4 if mean < 90 else 0.7)


def detect_scoreboard(frame: np.ndarray) -> dict | None:
    """Find the dark digit strip. Falls back to the box that worked on the first 1080p game."""
    height, width = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    sx, sy = width / 1920.0, height / 1080.0
    candidates: list[tuple[float, tuple[int, int, int, int]]] = []

    dark = (gray < 70).astype(np.uint8) * 255
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((5, 15), np.uint8))
    contours, _ = cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for contour in contours:
        x, y, w, h = cv2.boundingRect(contour)
        if y < height * 0.45 or w < int(180 * sx) or h < int(28 * sy) or h > int(160 * sy):
            continue
        if w / max(1, h) < 2.4:
            continue
        candidates.append((_window_score(gray, x, y, w, h) + 8, (x, y, w, h)))

    prior = (int(750 * sx), int(935 * sy), int(420 * sx), int(70 * sy))
    prior_score = _window_score(gray, *prior)
    if prior_score > 25:
        candidates.append((prior_score, prior))

    if not candidates:
        return None
    score, (x, y, w, h) = max(candidates, key=lambda item: item[0])
    confidence = max(0.0, min(1.0, score / 50.0))
    if confidence < 0.45:
        return None
    return {"x": int(x), "y": int(y), "w": int(w), "h": int(h), "confidence": round(confidence, 3)}


def _tokens(result) -> list[tuple[float, str]]:
    tokens: list[tuple[float, str]] = []
    for item in result or []:
        box, text, conf = item[0], item[1], item[2]
        if float(conf) < 0.4:
            continue
        xs = [p[0] for p in box]
        tokens.append((sum(xs) / len(xs), str(text).strip()))
    tokens.sort(key=lambda pair: pair[0])
    return tokens


def parse_score_text(tokens: list[tuple[float, str]]) -> tuple[int | None, int | None, int | None, str]:
    """Return set, left score, right score, raw text from left-to-right OCR tokens."""
    raw = " ".join(text for _, text in tokens)
    set_number: int | None = None
    numbers: list[tuple[float, int]] = []
    label_right = None
    for cx, text in tokens:
        upper = text.upper().replace(" ", "")
        if "SET" in upper or upper in {"S", "S1", "S2", "S3", "S4", "S5"}:
            label_right = cx
            found = re.findall(r"\d{1,2}", text)
            if found:
                set_number = int(found[0])
            continue
        for match in re.finditer(r"\d{1,2}", text):
            numbers.append((cx, int(match.group())))
    if set_number is None and label_right is not None and numbers:
        nearest = min(numbers, key=lambda item: abs(item[0] - label_right))
        if abs(nearest[0] - label_right) < 180:
            set_number = nearest[1]
            numbers = [item for item in numbers if item is not nearest]
    elif set_number is not None and numbers:
        # Drop a repeated set digit that OCR also returned as its own token.
        near = [item for item in numbers if label_right is not None and abs(item[0] - label_right) < 80 and item[1] == set_number]
        if near:
            numbers = [item for item in numbers if item not in near]
    numbers.sort(key=lambda item: item[0])
    left = numbers[0][1] if len(numbers) >= 1 else None
    right = numbers[1][1] if len(numbers) >= 2 else None
    if len(numbers) > 2 and set_number is None and numbers[0][1] <= 5:
        set_number = numbers[0][1]
        left, right = numbers[1][1], numbers[2][1]
    return set_number, left, right, raw


def read_crop(image: np.ndarray) -> tuple[int | None, int | None, int | None, str]:
    """OCR one scoreboard crop. `image` is BGR."""
    if image.size == 0:
        return None, None, None, ""
    scaled = cv2.resize(image, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    result, _ = get_ocr()(scaled)
    return parse_score_text(_tokens(result))


def assign_sets(readings: list[Reading]) -> list[Reading]:
    current = 1
    last: Reading | None = None
    for reading in readings:
        if reading.set_number:
            current = reading.set_number
        elif (
            last
            and last.left is not None
            and last.right is not None
            and reading.left is not None
            and reading.right is not None
            and reading.left + reading.right + 3 < last.left + last.right
            and reading.left <= 3
            and reading.right <= 3
        ):
            current += 1
            reading.set_number = current
        else:
            reading.set_number = reading.set_number or current
        if reading.left is not None:
            last = reading
    return readings


def smooth_readings(readings: list[Reading]) -> list[Reading]:
    """Keep a sample when a neighbor agrees, so a single OCR blink is ignored."""
    kept: list[Reading] = []
    for index, reading in enumerate(readings):
        if reading.left is None or reading.right is None:
            continue
        prev = readings[index - 1] if index else None
        nxt = readings[index + 1] if index + 1 < len(readings) else None

        def agrees(other: Reading | None) -> bool:
            return bool(other and other.left == reading.left and other.right == reading.right)

        if agrees(prev) or agrees(nxt) or (prev is None and nxt is None):
            kept.append(reading)
    return assign_sets(kept)


def sample_video(path: str, box: dict, step: float = 1.0, progress=None) -> list[Reading]:
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError(f"could not open video: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    duration = frame_count / fps if fps else 0
    x, y, w, h = int(box["x"]), int(box["y"]), int(box["w"]), int(box["h"])
    readings: list[Reading] = []
    t = 0.0
    while t <= duration + 0.01:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, frame = cap.read()
        if not ok:
            break
        crop = frame[y : y + h, x : x + w]
        set_number, left, right, raw = read_crop(crop)
        readings.append(Reading(round(t, 3), set_number, left, right, raw))
        if progress and duration and int(t) % 15 == 0:
            progress(t, duration)
        t += step
    cap.release()
    return readings
