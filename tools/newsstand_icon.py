"""Draws Newsstand's icon: the catalog's dark tile with a folded newspaper on it, an amber masthead, a picture of a
pixel controller and lines of text. Writes plugins/newsstand/icon.png (192 x 192). Needs only the standard library."""
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "plugins" / "newsstand" / "icon.png"

# The controller in the picture, one character to a pixel block.
PAD = [
    "0011000001100",
    "0111111111110",
    "1101111110111",
    "1000111101011",
    "1101111111111",
    "1111110111111",
    "1110000000111",
]


def box(x, y, x0, y0, x1, y1, r):
    """Whether (x, y) is inside the rounded rectangle."""
    if not (x0 <= x <= x1 and y0 <= y <= y1):
        return False
    cx, cy = min(max(x, x0 + r), x1 - r), min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def icon_at(x, y):
    if not box(x, y, 0, 0, 191, 191, 42):
        return None
    if box(x, y, 36, 44, 162, 160, 12):                                   # the page's shadow
        if not box(x, y, 30, 36, 156, 152, 12):
            return (12, 11, 15)
    if box(x, y, 30, 36, 156, 152, 12):                                   # the page
        if y <= 62:                                                       # the masthead
            if 44 <= x <= 142 and 46 <= y <= 52 and (int(x) - 44) % 14 < 10:
                return (120, 78, 16)
            return (245, 181, 74)
        if 42 <= x <= 96 and 72 <= y <= 120:                               # the picture
            gx, gy = (x - 44.5) // 4, (y - 82) // 4
            if 0 <= gx < 13 and 0 <= gy < 7 and PAD[int(gy)][int(gx)] == "1":
                return (245, 181, 74)
            return (52, 92, 214)
        for (lx0, lx1, ly) in ((104, 144, 74), (104, 140, 86), (104, 144, 98), (104, 132, 110),
                               (42, 144, 128), (42, 120, 140)):
            if box(x, y, lx0, ly, lx1, ly + 5, 2.5):
                return (150, 142, 128)
        return (240, 233, 216)
    return (22, 21, 27)


def icon_pixel(x, y):
    """Four samples to a pixel, so curves come out smooth."""
    r = g = b = a = 0
    for dx in (0.25, 0.75):
        for dy in (0.25, 0.75):
            c = icon_at(x + dx, y + dy)
            if c:
                r += c[0]; g += c[1]; b += c[2]; a += 255
    n = max(1, a // 255)
    return (r // n, g // n, b // n, a // 4)


def png(path, size, pixel):
    rows = b"".join(b"\x00" + bytes(v for x in range(size) for v in pixel(x, y)) for y in range(size))
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    png(OUT, 192, icon_pixel)
    print("wrote", OUT)
