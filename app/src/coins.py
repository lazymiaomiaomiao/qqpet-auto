"""主页金币数量识别：OCR 整屏，取顶部状态栏最右侧的类金币数字。

主页顶部状态栏从左到右依次是 星星 / 爪印 / 金币 三个数值，
金币在最右侧；格式如 "1.6k"（=1600），也兼容纯数字和 w/万 单位。
（原实现靠 main_sign 模板定位后裁剪右侧区域，现改为全屏 OCR，分辨率无关。）
"""
from __future__ import annotations

import re
import time
from collections import Counter

import numpy as np
from PIL import Image

from .ocr import ocr_fullscreen, ocr_texts
from .progress import log

# 金币栏在屏幕顶部的纵向范围（相对高度比例）
COIN_BAR_TOP = 0.08
COIN_BAR_BOTTOM = 0.22
# 金币图标/数字在顶部右半区（避开左侧等级/爪印数字）
COIN_BAR_LEFT = 0.45
COIN_BAR_RIGHT = 0.96

_COIN_RE = re.compile(r'^(\d+(?:\.\d+)?)([kKwW万]?)$')


def parse_coin(text: str) -> int | None:
    """解析金币文本为数值，如 '1.6k' -> 1600，'800' -> 800；无法解析返回 None。"""
    m = _COIN_RE.match(text.strip().replace(',', '').replace(' ', ''))
    if not m:
        return None
    value = float(m.group(1))
    unit = m.group(2).lower()
    if unit == 'k':
        value *= 1000
    elif unit in ('w', '万'):
        value *= 10000
    return int(value)


def _read_coins_crop(screen: np.ndarray) -> int | None:
    """直接裁剪顶部金币栏并放大 2 倍后 OCR，避免整屏缩放丢笔画（如 615 -> 15）。"""
    h, w = screen.shape[:2]
    y1, y2 = int(h * COIN_BAR_TOP), int(h * COIN_BAR_BOTTOM)
    x1, x2 = int(w * COIN_BAR_LEFT), int(w * COIN_BAR_RIGHT)
    crop = screen[y1:y2, x1:x2]
    if crop.size == 0:
        return None
    # 放大 2 倍显著提高小号数字（尤其是百位/千位首位）识别率
    up = np.asarray(
        Image.fromarray(crop).resize((crop.shape[1] * 2, crop.shape[0] * 2), Image.LANCZOS)
    )
    candidates = []
    for text, x, _y, score in ocr_texts(up):
        if score < 0.55:
            continue
        coins = parse_coin(text)
        if coins is not None:
            candidates.append((x, coins))
    if not candidates:
        return None
    return max(candidates)[1]


def read_coins(screen: np.ndarray) -> int | None:
    """OCR 识别主页金币数量：优先高精度裁剪放大识别，失败再回退整屏 OCR。"""
    coins = _read_coins_crop(screen)
    if coins is not None:
        return coins
    h = screen.shape[0]
    y1, y2 = int(h * COIN_BAR_TOP), int(h * COIN_BAR_BOTTOM)
    candidates = []
    for text, x, y, _ in ocr_fullscreen(screen):
        if not (y1 <= y <= y2):
            continue
        val = parse_coin(text)
        if val is not None:
            candidates.append((x, val))
    if not candidates:
        return None
    return max(candidates)[1]


def read_coins_verified(
    screen_fn,
    threshold: int | None = None,
    attempts: int = 3,
    interval: float = 0.6,
) -> int | None:
    """带复读校验的金币识别：防止单帧漏字（如 615 -> 15）误触发打工。

    - 首次识别 >= threshold（或未传阈值且识别成功）时直接返回，零额外耗时；
    - 首次识别失败或 < threshold（低金币即将切去打工）时，连续复读 up to attempts 次，
      取众数（无明显众数时取最大值，避免单次截断误判）。
    """
    first = read_coins(screen_fn())
    if first is not None and threshold is not None and first >= threshold:
        return first
    if first is not None and threshold is None:
        return first

    reads = [first] if first is not None else []
    for _ in range(max(0, attempts - 1)):
        time.sleep(interval)
        val = read_coins(screen_fn())
        if val is not None:
            reads.append(val)
    if not reads:
        return None
    if len(reads) == 1:
        return reads[0]
    # 众数优先；平票时取更大值（低位截断远比多读一位常见，如 615 -> 15）
    counts = Counter(reads)
    top_freq = max(counts.values())
    best = max(v for v, c in counts.items() if c == top_freq)
    if first != best:
        log(f'金币复读纠偏: 首次={first}，多次读值={reads} -> 采用 {best}')
    return best
