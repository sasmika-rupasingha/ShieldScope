"""
Draws ShieldScope's toolbar/store icons as PNG (16, 32, 48, 128) with no image libraries.
Shapes are described in a 128x128 space and rendered with 4x supersampling.

    python scripts/make_icons.py            (run inside extension/)
"""

import math
import struct
import sys
import zlib
from pathlib import Path


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


# ---- shapes: each returns True if (x, y) in 128-space is inside ----
def rounded_rect(x0, y0, x1, y1, r):
    def inside(x, y):
        if not (x0 <= x <= x1 and y0 <= y <= y1):
            return False
        cx = min(max(x, x0 + r), x1 - r)
        cy = min(max(y, y0 + r), y1 - r)
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r

    return inside


def circle(cx, cy, r):
    return lambda x, y: (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def ring(cx, cy, r, w):
    return lambda x, y: (r - w / 2) ** 2 <= (x - cx) ** 2 + (y - cy) ** 2 <= (r + w / 2) ** 2


def segment(ax, ay, bx, by, w):
    """Thick line with round caps."""

    def inside(x, y):
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        px, py = ax + t * dx, ay + t * dy
        return (x - px) ** 2 + (y - py) ** 2 <= (w / 2) ** 2

    return inside


def polygon(points):
    def inside(x, y):
        hit = False
        j = len(points) - 1
        for i, (xi, yi) in enumerate(points):
            xj, yj = points[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                hit = not hit
            j = i
        return hit

    return inside


def arc_band(cx, cy, r, w, start_deg, end_deg):
    """Part of a ring between two angles (0 deg = right, counter-clockwise, y up)."""

    def inside(x, y):
        d = math.hypot(x - cx, y - cy)
        if not (r - w / 2 <= d <= r + w / 2):
            return False
        a = math.degrees(math.atan2(cy - y, x - cx)) % 360
        return start_deg <= a <= end_deg

    return inside


def render(layers, size: int) -> bytes:
    ss = 4
    n = size * ss
    scale = 128 / n
    acc = [[0, 0, 0, 0] for _ in range(size * size)]
    for py in range(n):
        y = (py + 0.5) * scale
        for px in range(n):
            x = (px + 0.5) * scale
            color = None
            for shape, rgb in layers:
                if shape(x, y):
                    color = rgb
            if color:
                a = acc[(py // ss) * size + (px // ss)]
                a[0] += color[0]
                a[1] += color[1]
                a[2] += color[2]
                a[3] += 1
    raw = bytearray()
    total = ss * ss
    for row in range(size):
        raw.append(0)
        for col in range(size):
            r, g, b, cnt = acc[row * size + col]
            if cnt:
                raw += bytes((r // cnt, g // cnt, b // cnt, round(255 * cnt / total)))
            else:
                raw += b"\x00\x00\x00\x00"

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


# ---- ShieldScope: an olive shield with a check, a small scope ring on a slate tile ----
TILE, OLIVE, LIGHT, SLATE = hex_rgb("#2B3330"), hex_rgb("#56701A"), hex_rgb("#E9EFD8"), hex_rgb("#3B4541")
SHIELD = [(64, 14), (104, 28), (104, 62), (98, 84), (84, 102), (64, 116), (44, 102), (30, 84), (24, 62), (24, 28)]
LAYERS = [
    (rounded_rect(4, 4, 124, 124, 28), TILE),
    (polygon(SHIELD), OLIVE),
    (polygon([(64, 24), (95, 35), (95, 62), (90, 80), (79, 95), (64, 106), (49, 95), (38, 80), (33, 62), (33, 35)]), hex_rgb("#6B8A22")),
    (segment(45, 64, 58, 77, 10), LIGHT),
    (segment(58, 77, 84, 49, 10), LIGHT),
]

if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "public/icons")
    out.mkdir(parents=True, exist_ok=True)
    for s in (16, 32, 48, 128):
        (out / f"icon-{s}.png").write_bytes(render(LAYERS, s))
    print("icons written to", out)
