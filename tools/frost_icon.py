"""Draws Frost's icon: the catalog's dark tile with bright colors glowing on it, and a pane of frosted glass in front
of them with a row of three small tiles, the middle one ringed. Writes plugins/frost/icon.png (192 x 192). Needs only
the standard library."""
import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "plugins" / "frost" / "icon.png"

# The colors behind the glass: (x, y, radius, color).
BLOBS = [
    (58, 52, 46, (160, 92, 255)),
    (140, 66, 40, (64, 190, 255)),
    (120, 150, 48, (255, 120, 92)),
    (46, 146, 30, (255, 196, 80)),
]
BASE = (22, 21, 27)
PANE = (26, 70, 166, 150, 22)          # x0, y0, x1, y1, corner
TILES = [(40, 96, 72, 128), (80, 90, 112, 134), (120, 96, 152, 128)]


def box(x, y, x0, y0, x1, y1, r):
    """Whether (x, y) is inside the rounded rectangle."""
    if not (x0 <= x <= x1 and y0 <= y <= y1):
        return False
    cx, cy = min(max(x, x0 + r), x1 - r), min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def glow(x, y, soft):
    """The colors at (x, y): sharp-edged glows, or (soft) the same seen through frosted glass."""
    c = BASE
    for bx, by, r, col in BLOBS:
        r = r * (1.5 if soft else 1)
        d = math.hypot(x - bx, y - by) / r
        t = max(0.0, 1 - d * d) ** (1.2 if soft else 2.2)
        c = mix(c, col, t * (0.75 if soft else 0.95))
    return c


def icon_at(x, y):
    if not box(x, y, 0, 0, 191, 191, 42):
        return None
    x0, y0, x1, y1, r = PANE
    # The pane's shadow, a little below it.
    if box(x, y, x0 + 2, y0 + 6, x1 + 2, y1 + 8, r) and not box(x, y, x0, y0, x1, y1, r):
        return mix(glow(x, y, False), (0, 0, 0), 0.45)
    if not box(x, y, x0, y0, x1, y1, r):
        return glow(x, y, False)
    # The glass: the colors behind it softened, lightened, with a sheen on its upper half and a bright rim.
    c = mix(glow(x, y, True), (255, 255, 255), 0.16 if y < (y0 + y1) / 2 else 0.08)
    if not box(x, y, x0 + 2, y0 + 2, x1 - 2, y1 - 2, r - 2):
        c = mix(c, (255, 255, 255), 0.55 if y < y0 + 10 else 0.3)
    for i, (tx0, ty0, tx1, ty1) in enumerate(TILES):
        if i == 1 and box(x, y, tx0 - 4, ty0 - 4, tx1 + 4, ty1 + 4, 12) and not box(x, y, tx0, ty0, tx1, ty1, 9):
            return mix(c, (255, 255, 255), 0.85)                              # the selected tile's ring
        if box(x, y, tx0, ty0, tx1, ty1, 9):
            col = [(255, 150, 110), (150, 110, 255), (90, 200, 255)][i]
            shade = mix(col, (255, 255, 255), 0.35 * max(0.0, 1 - (y - ty0) / (ty1 - ty0) * 2))
            return shade if i == 1 else mix(shade, c, 0.35)
    return c


def icon_pixel(x, y):
    """Sixteen samples to a pixel, so curves come out smooth."""
    r = g = b = n = 0
    for dx in (0.125, 0.375, 0.625, 0.875):
        for dy in (0.125, 0.375, 0.625, 0.875):
            c = icon_at(x + dx, y + dy)
            if c:
                r += c[0]; g += c[1]; b += c[2]; n += 1
    if not n:
        return (0, 0, 0, 0)
    return (int(r / n), int(g / n), int(b / n), n * 255 // 16)


def png(path, size, pixel):
    rows = b"".join(b"\x00" + bytes(v for x in range(size) for v in pixel(x, y)) for y in range(size))
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    png(OUT, 192, icon_pixel)
    print("wrote", OUT)
