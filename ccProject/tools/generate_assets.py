#!/usr/bin/env python3
"""
Procedural 2.5D cozy vector PNG texture & WAV SFX generator for Express Sort (驿站大整理).
Zero external dependencies (Python 3 stdlib only). Produces crisp anti-aliased RGBA PNGs
and synthesized WAV sound effects under assets/resources/.
"""

import math
import os
import random
import struct
import wave
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(ROOT, "assets", "resources", "textures")
AUDIO_DIR = os.path.join(ROOT, "assets", "resources", "audio")


# ---------------------------------------------------------------------------
# Pure Python Anti-Aliased RGBA Canvas (SDF Primitives + PNG Encoder)
# ---------------------------------------------------------------------------

def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def hex_rgba(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def lerp_color(c1, c2, t):
    t = clamp(t)
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
        int(c1[3] + (c2[3] - c1[3]) * t),
    )


class Canvas:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.buf = bytearray(w * h * 4)

    def blend_pixel(self, x, y, r, g, b, a):
        if x < 0 or x >= self.w or y < 0 or y >= self.h or a <= 0:
            return
        idx = (y * self.w + x) * 4
        sa = a / 255.0
        da = self.buf[idx + 3] / 255.0
        oa = sa + da * (1.0 - sa)
        if oa <= 0.0:
            return
        inv = 1.0 - sa
        self.buf[idx] = int(clamp((r * sa + self.buf[idx] * da * inv) / oa, 0, 255))
        self.buf[idx + 1] = int(clamp((g * sa + self.buf[idx + 1] * da * inv) / oa, 0, 255))
        self.buf[idx + 2] = int(clamp((b * sa + self.buf[idx + 2] * da * inv) / oa, 0, 255))
        self.buf[idx + 3] = int(clamp(oa * 255.0, 0, 255))

    def fill_sdf(self, bbox, sdf_fn, color, outline_color=None, outline_w=0.0, grad_color=None):
        x0 = max(0, int(math.floor(bbox[0] - outline_w - 2)))
        y0 = max(0, int(math.floor(bbox[1] - outline_w - 2)))
        x1 = min(self.w - 1, int(math.ceil(bbox[2] + outline_w + 2)))
        y1 = min(self.h - 1, int(math.ceil(bbox[3] + outline_w + 2)))
        bh = max(1.0, bbox[3] - bbox[1])
        for y in range(y0, y1 + 1):
            py = y + 0.5
            ty = clamp((py - bbox[1]) / bh)
            fc = lerp_color(color, grad_color, ty) if grad_color else color
            for x in range(x0, x1 + 1):
                d = sdf_fn(x + 0.5, py)
                if outline_color and outline_w > 0:
                    if d <= outline_w + 1.0:
                        if d <= 0.5:
                            # Inner fill + border transition
                            if d > -outline_w + 0.5:
                                t_out = clamp(d + outline_w - 0.5)
                                c_mix = lerp_color(fc, outline_color, t_out)
                                alpha = clamp(0.5 - d) * c_mix[3]
                                if d > -0.5:
                                    # Outer edge of outline
                                    cov = clamp(outline_w * 0.5 + 0.5 - d)
                                    self.blend_pixel(x, y, outline_color[0], outline_color[1], outline_color[2], int(outline_color[3] * cov))
                                else:
                                    self.blend_pixel(x, y, c_mix[0], c_mix[1], c_mix[2], int(c_mix[3]))
                            else:
                                self.blend_pixel(x, y, fc[0], fc[1], fc[2], fc[3])
                        else:
                            cov = clamp(outline_w * 0.5 + 0.5 - d)
                            if cov > 0:
                                self.blend_pixel(x, y, outline_color[0], outline_color[1], outline_color[2], int(outline_color[3] * cov))
                else:
                    cov = clamp(0.5 - d)
                    if cov > 0:
                        self.blend_pixel(x, y, fc[0], fc[1], fc[2], int(fc[3] * cov))

    def rounded_rect(self, x, y, w, h, r, color, outline_color=None, outline_w=0.0, grad_color=None):
        cx, cy = x + w * 0.5, y + h * 0.5
        hx, hy = max(0.0, w * 0.5 - r), max(0.0, h * 0.5 - r)

        def sdf(px, py):
            qx = abs(px - cx) - hx
            qy = abs(py - cy) - hy
            return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r

        self.fill_sdf((x, y, x + w, y + h), sdf, color, outline_color, outline_w, grad_color)

    def circle(self, cx, cy, r, color, outline_color=None, outline_w=0.0, grad_color=None):
        def sdf(px, py):
            return math.hypot(px - cx, py - cy) - r

        self.fill_sdf((cx - r, cy - r, cx + r, cy + r), sdf, color, outline_color, outline_w, grad_color)

    def ellipse(self, cx, cy, rx, ry, color):
        def sdf(px, py):
            nx = (px - cx) / max(rx, 0.1)
            ny = (py - cy) / max(ry, 0.1)
            d = math.hypot(nx, ny)
            return (d - 1.0) * min(rx, ry)

        self.fill_sdf((cx - rx, cy - ry, cx + rx, cy + ry), sdf, color)

    def line(self, x1, y1, x2, y2, thickness, color):
        dx, dy = x2 - x1, y2 - y1
        l2 = dx * dx + dy * dy
        hw = thickness * 0.5

        def sdf(px, py):
            if l2 < 1e-6:
                return math.hypot(px - x1, py - y1) - hw
            t = clamp(((px - x1) * dx + (py - y1) * dy) / l2)
            return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)) - hw

        bx0, by0 = min(x1, x2) - hw, min(y1, y2) - hw
        bx1, by1 = max(x1, x2) + hw, max(y1, y2) + hw
        self.fill_sdf((bx0, by0, bx1, by1), sdf, color)

    def polygon(self, pts, color, outline_color=None, outline_w=0.0, grad_color=None):
        n = len(pts)
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        bbox = (min(xs), min(ys), max(xs), max(ys))

        def sdf(px, py):
            min_d2 = 1e18
            inside = False
            j = n - 1
            for i in range(n):
                xi, yi = pts[i]
                xj, yj = pts[j]
                if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi):
                    inside = not inside
                ex, ey = xj - xi, yj - yi
                el2 = ex * ex + ey * ey
                t = clamp(((px - xi) * ex + (py - yi) * ey) / (el2 + 1e-12))
                dx = px - (xi + t * ex)
                dy = py - (yi + t * ey)
                d2 = dx * dx + dy * dy
                if d2 < min_d2:
                    min_d2 = d2
                j = i
            d = math.sqrt(min_d2)
            return -d if inside else d

        self.fill_sdf(bbox, sdf, color, outline_color, outline_w, grad_color)

    def save_png(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        raw = bytearray()
        stride = self.w * 4
        for y in range(self.h):
            raw.append(0)
            raw.extend(self.buf[y * stride : (y + 1) * stride])

        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

        ihdr = struct.pack(">IIBBBBB", self.w, self.h, 8, 6, 0, 0, 0)
        idat = zlib.compress(bytes(raw), 9)
        png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
        with open(path, "wb") as f:
            f.write(png)


# ---------------------------------------------------------------------------
# Parcel 2.5D Vector Art Drawing
# ---------------------------------------------------------------------------

OUTLINE = hex_rgba("#4A3222")


def draw_shipping_label(c, x, y, w=26, h=16):
    c.rounded_rect(x, y, w, h, 3, hex_rgba("#FFFDF8"), hex_rgba("#C9B9A6"), 1.0)
    # Tiny barcode bars
    bx = x + 4
    widths = [2, 1, 2, 1, 3, 1, 2]
    for bw in widths:
        if bx + bw > x + w - 3:
            break
        c.rounded_rect(bx, y + 7, bw, h - 10, 0.4, hex_rgba("#4A3222"))
        bx += bw + 1.5
    c.rounded_rect(x + 4, y + 3, w - 8, 2.2, 1.0, hex_rgba("#E07A5F"))


def draw_star_poly(cx, cy, r_out, r_in, points=5, rot=-math.pi / 2):
    pts = []
    for i in range(points * 2):
        r = r_out if i % 2 == 0 else r_in
        ang = rot + i * math.pi / points
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


def draw_icon(c, icon_type, cx, cy, size=22):
    white = hex_rgba("#FFFFFF")
    dark = hex_rgba("#4A3222")
    if icon_type == "tape":
        # Corrugated arrow + box icon
        c.rounded_rect(cx - 14, cy - 10, 28, 20, 4, hex_rgba("#F5E2C4"), dark, 1.5)
        c.line(cx - 7, cy + 4, cx - 7, cy - 4, 2.8, hex_rgba("#C86D3B"))
        c.line(cx - 7, cy - 4, cx - 10, cy - 1, 2.4, hex_rgba("#C86D3B"))
        c.line(cx - 7, cy - 4, cx - 4, cy - 1, 2.4, hex_rgba("#C86D3B"))
        c.line(cx + 6, cy + 4, cx + 6, cy - 4, 2.8, hex_rgba("#C86D3B"))
        c.line(cx + 6, cy - 4, cx + 3, cy - 1, 2.4, hex_rgba("#C86D3B"))
        c.line(cx + 6, cy - 4, cx + 9, cy - 1, 2.4, hex_rgba("#C86D3B"))
    elif icon_type == "shirt":
        pts = [
            (cx - 8, cy - 12), (cx + 8, cy - 12),
            (cx + 18, cy - 4), (cx + 13, cy + 4),
            (cx + 10, cy + 1), (cx + 10, cy + 14),
            (cx - 10, cy + 14), (cx - 10, cy + 1),
            (cx - 13, cy + 4), (cx - 18, cy - 4),
        ]
        c.polygon(pts, white, hex_rgba("#C9517A"), 1.6)
        c.circle(cx, cy - 11, 4.5, hex_rgba("#F78FB3"))
    elif icon_type == "seal":
        c.circle(cx, cy - 6, 7, hex_rgba("#D64545"), dark, 1.5)
        c.circle(cx, cy + 10, 5.5, hex_rgba("#D64545"), dark, 1.5)
        c.line(cx, cy - 4, cx, cy + 10, 2.5, hex_rgba("#FFF5E4"))
    elif icon_type == "snowflake":
        col = hex_rgba("#2D9CDB")
        for k in range(3):
            ang = k * math.pi / 3.0
            dx, dy = math.cos(ang) * 16, math.sin(ang) * 16
            c.line(cx - dx, cy - dy, cx + dx, cy + dy, 3.4, col)
        c.circle(cx, cy, 4.5, white, col, 1.8)
    elif icon_type == "fragile":
        # Wine glass icon
        c.polygon([
            (cx - 10, cy - 14), (cx + 10, cy - 14),
            (cx + 8, cy - 1), (cx + 2, cy + 4),
            (cx - 2, cy + 4), (cx - 8, cy - 1),
        ], white)
        c.line(cx, cy + 3, cx, cy + 14, 3.2, white)
        c.line(cx - 8, cy + 14, cx + 8, cy + 14, 3.2, white)
        c.line(cx - 2, cy - 13, cx + 2, cy - 6, 2.2, hex_rgba("#D9383A"))
    elif icon_type == "bolt":
        pts = [
            (cx + 3, cy - 16), (cx - 11, cy + 2),
            (cx - 1, cy + 2), (cx - 4, cy + 16),
            (cx + 11, cy - 2), (cx + 1, cy - 2),
        ]
        c.polygon(pts, hex_rgba("#FFD166"), hex_rgba("#B07D16"), 1.4)
    elif icon_type == "scroll":
        c.circle(cx, cy, 13, hex_rgba("#FFF4DE"), dark, 1.6)
        c.circle(cx, cy, 6, hex_rgba("#F28B30"), dark, 1.4)
    elif icon_type == "apple":
        c.circle(cx - 5, cy + 2, 10, hex_rgba("#E84A5F"), dark, 1.4)
        c.circle(cx + 5, cy + 2, 10, hex_rgba("#E84A5F"), dark, 1.4)
        c.line(cx, cy - 7, cx + 2, cy - 14, 2.6, dark)
        c.ellipse(cx + 6, cy - 11, 5.5, 3, hex_rgba("#38A169"))
    elif icon_type == "globe":
        c.circle(cx, cy, 14, hex_rgba("#3B82F6"), dark, 1.6)
        c.ellipse(cx - 4, cy - 3, 6, 4, hex_rgba("#4ADE80"))
        c.ellipse(cx + 5, cy + 5, 5, 4, hex_rgba("#4ADE80"))
        c.line(cx - 13, cy, cx + 13, cy, 1.6, white)
    elif icon_type == "bow":
        c.polygon([(cx, cy), (cx - 16, cy - 10), (cx - 16, cy + 10)], hex_rgba("#FFE5F1"), dark, 1.4)
        c.polygon([(cx, cy), (cx + 16, cy - 10), (cx + 16, cy + 10)], hex_rgba("#FFE5F1"), dark, 1.4)
        c.circle(cx, cy, 5.5, hex_rgba("#FF9EC7"), dark, 1.4)
    elif icon_type == "book":
        c.rounded_rect(cx - 14, cy - 12, 28, 24, 3, hex_rgba("#FFF9EC"), dark, 1.5)
        c.line(cx, cy - 11, cx, cy + 11, 2.2, hex_rgba("#2B4C7E"))
        c.line(cx - 10, cy - 4, cx - 3, cy - 4, 2.0, hex_rgba("#94A3B8"))
        c.line(cx - 10, cy + 2, cx - 3, cy + 2, 2.0, hex_rgba("#94A3B8"))
        c.line(cx + 3, cy - 4, cx + 10, cy - 4, 2.0, hex_rgba("#94A3B8"))
        c.line(cx + 3, cy + 2, cx + 10, cy + 2, 2.0, hex_rgba("#94A3B8"))
    elif icon_type == "paw":
        col = hex_rgba("#7C3F19")
        c.ellipse(cx, cy + 6, 9, 7, col)
        c.circle(cx - 10, cy - 4, 4.2, col)
        c.circle(cx - 3.5, cy - 9, 4.2, col)
        c.circle(cx + 3.5, cy - 9, 4.2, col)
        c.circle(cx + 10, cy - 4, 4.2, col)
    elif icon_type == "cross":
        col = hex_rgba("#22A06B")
        c.rounded_rect(cx - 5, cy - 15, 10, 30, 3, col)
        c.rounded_rect(cx - 15, cy - 5, 30, 10, 3, col)
    elif icon_type == "flower":
        pet = hex_rgba("#FFF0F6")
        for k in range(5):
            ang = k * 2 * math.pi / 5.0 - math.pi / 2
            c.circle(cx + math.cos(ang) * 9, cy + math.sin(ang) * 9, 6.2, pet)
        c.circle(cx, cy, 5.5, hex_rgba("#FBBF24"))
    elif icon_type == "tent":
        c.polygon([(cx, cy - 15), (cx + 16, cy + 12), (cx - 16, cy + 12)], hex_rgba("#FEF3C7"), dark, 1.5)
        c.polygon([(cx, cy - 2), (cx + 6, cy + 12), (cx - 6, cy + 12)], hex_rgba("#5C6B43"))
    elif icon_type == "star":
        c.polygon(draw_star_poly(cx, cy, 16, 7.2), hex_rgba("#FDE047"), hex_rgba("#B45309"), 1.6)


def generate_parcel_png(spec, out_path):
    c = Canvas(128, 128)
    shape = spec["shape"]
    top_col = hex_rgba(spec["top"])
    front_col = hex_rgba(spec["front"])
    grad_col = hex_rgba(spec["grad"])

    # Soft cast shadow on shelf floor
    c.ellipse(64, 114, 46, 9, (74, 50, 34, 55))

    if shape == "box":
        # Standard 2.5D cardboard/cube box
        c.polygon([(20, 38), (32, 22), (96, 22), (108, 38)], top_col, OUTLINE, 2.5)
        c.rounded_rect(18, 36, 92, 76, 8, front_col, OUTLINE, 2.5, grad_col)
        # Center packaging tape
        c.rounded_rect(57, 22, 14, 24, 2, hex_rgba(spec.get("tape", "#F4DFB6"), 235), OUTLINE, 1.2)
        draw_icon(c, spec["icon"], 64, 78)
        draw_shipping_label(c, 25, 42, 24, 14)

    elif shape == "pouch":
        # Puffy courier mailer bag
        c.rounded_rect(22, 24, 84, 88, 18, front_col, OUTLINE, 2.6, grad_col)
        # Top crimped seal strip
        c.rounded_rect(26, 24, 76, 13, 6, top_col, OUTLINE, 1.8)
        # Gloss highlight
        c.rounded_rect(30, 42, 8, 52, 4, (255, 255, 255, 70))
        draw_icon(c, spec["icon"], 64, 74)
        draw_shipping_label(c, 74, 42, 24, 14)

    elif shape == "envelope":
        # Tall document kraft envelope
        c.rounded_rect(26, 14, 76, 98, 7, front_col, OUTLINE, 2.5, grad_col)
        c.polygon([(28, 16), (100, 16), (64, 46)], top_col, OUTLINE, 2.2)
        draw_icon(c, spec["icon"], 64, 62)
        draw_shipping_label(c, 34, 88, 30, 15)

    elif shape == "cooler":
        # Wide insulated foam box with thick lid
        c.rounded_rect(12, 30, 104, 20, 7, top_col, OUTLINE, 2.5)
        c.rounded_rect(15, 46, 98, 66, 8, front_col, OUTLINE, 2.5, grad_col)
        # Blue strap bands
        c.rounded_rect(28, 30, 8, 82, 2, hex_rgba("#38BDF8"), OUTLINE, 1.2)
        c.rounded_rect(92, 30, 8, 82, 2, hex_rgba("#38BDF8"), OUTLINE, 1.2)
        draw_icon(c, spec["icon"], 64, 79)

    elif shape == "tube":
        # Tall cylindrical poster tube
        c.rounded_rect(38, 18, 52, 94, 12, front_col, OUTLINE, 2.5, grad_col)
        c.ellipse(64, 22, 26, 9, top_col)
        c.rounded_rect(36, 15, 56, 14, 6, hex_rgba("#FFF4DE"), OUTLINE, 2.2)
        c.rounded_rect(36, 98, 56, 14, 6, hex_rgba("#FFF4DE"), OUTLINE, 2.2)
        draw_icon(c, spec["icon"], 64, 64)

    elif shape == "basket":
        # Fruit / gift carton with top handle
        c.rounded_rect(44, 14, 40, 18, 9, (0, 0, 0, 0), OUTLINE, 4.5)
        c.rounded_rect(18, 30, 92, 82, 10, front_col, OUTLINE, 2.5, grad_col)
        c.rounded_rect(18, 30, 92, 16, 6, top_col, OUTLINE, 1.8)
        draw_icon(c, spec["icon"], 64, 76)
        draw_shipping_label(c, 78, 90, 24, 14)

    elif shape == "gift":
        # Rounded square luxury gift box with cross ribbon
        c.rounded_rect(18, 28, 92, 84, 12, front_col, OUTLINE, 2.5, grad_col)
        c.rounded_rect(14, 24, 100, 20, 8, top_col, OUTLINE, 2.4)
        c.rounded_rect(57, 24, 14, 88, 2, hex_rgba("#F9A8D4"), OUTLINE, 1.3)
        c.rounded_rect(18, 66, 92, 12, 2, hex_rgba("#F9A8D4"), OUTLINE, 1.3)
        draw_icon(c, spec["icon"], 64, 34)

    elif shape == "wide_book":
        # Flat wide sturdy carton
        c.polygon([(14, 46), (26, 30), (102, 30), (114, 46)], top_col, OUTLINE, 2.5)
        c.rounded_rect(12, 44, 104, 68, 7, front_col, OUTLINE, 2.5, grad_col)
        draw_icon(c, spec["icon"], 64, 78)
        draw_shipping_label(c, 82, 50, 24, 14)

    elif shape == "pet_bag":
        # Standing pet food sack with cute ear tabs
        c.polygon([(26, 22), (44, 28), (84, 28), (102, 22), (106, 108), (22, 108)], front_col, OUTLINE, 2.6, grad_col)
        c.rounded_rect(26, 32, 76, 12, 5, top_col)
        draw_icon(c, spec["icon"], 64, 74)

    elif shape == "medkit":
        # Rounded white emergency medical kit
        c.rounded_rect(46, 16, 36, 16, 7, (0, 0, 0, 0), hex_rgba("#22A06B"), 4.5)
        c.rounded_rect(16, 28, 96, 84, 14, front_col, OUTLINE, 2.5, grad_col)
        c.rounded_rect(16, 28, 96, 18, 8, top_col, OUTLINE, 1.6)
        draw_icon(c, spec["icon"], 64, 76)

    elif shape == "flower_box":
        # Tall trapezoidal bouquet delivery box
        c.polygon([(24, 20), (104, 20), (96, 112), (32, 112)], front_col, OUTLINE, 2.5, grad_col)
        c.rounded_rect(20, 16, 88, 16, 6, top_col, OUTLINE, 2.2)
        draw_icon(c, spec["icon"], 64, 70)

    elif shape == "crate":
        # Rugged outdoor gear hard case
        c.rounded_rect(14, 28, 100, 84, 9, front_col, OUTLINE, 2.6, grad_col)
        c.rounded_rect(14, 28, 100, 18, 7, top_col, OUTLINE, 2.0)
        # Corner latches
        c.rounded_rect(24, 42, 12, 10, 2, hex_rgba("#4A3222"))
        c.rounded_rect(92, 42, 12, 10, 2, hex_rgba("#4A3222"))
        draw_icon(c, spec["icon"], 64, 78)

    elif shape == "mystery_star":
        # Starry blind-box collector cube
        c.polygon([(20, 36), (34, 20), (94, 20), (108, 36)], top_col, OUTLINE, 2.5)
        c.rounded_rect(18, 34, 92, 78, 10, front_col, OUTLINE, 2.5, grad_col)
        # Decorative sparkles
        c.circle(32, 52, 3.2, hex_rgba("#FDE047"))
        c.circle(96, 94, 3.2, hex_rgba("#FDE047"))
        c.circle(92, 48, 2.2, hex_rgba("#FFFFFF"))
        draw_icon(c, spec["icon"], 64, 74)

    c.save_png(out_path)


def generate_mystery_wrap(out_path):
    """Black shrink-wrapped mystery parcel with yellow '?' sticker."""
    c = Canvas(128, 128)
    c.ellipse(64, 114, 46, 9, (40, 30, 25, 65))
    c.polygon([(20, 38), (32, 22), (96, 22), (108, 38)], hex_rgba("#4B5563"), hex_rgba("#1F2937"), 2.5)
    c.rounded_rect(18, 36, 92, 76, 10, hex_rgba("#374151"), hex_rgba("#1F2937"), 2.6, hex_rgba("#1F2937"))
    # Glossy cellophane diagonal streaks
    c.line(28, 44, 54, 102, 5.0, (255, 255, 255, 42))
    c.line(42, 42, 64, 92, 3.0, (255, 255, 255, 28))
    c.line(80, 44, 98, 86, 4.0, (255, 255, 255, 32))
    # Yellow caution sticker
    c.rounded_rect(38, 48, 52, 52, 10, hex_rgba("#FACC15"), hex_rgba("#854D0E"), 2.2)
    # Bold '?' glyph drawn cleanly with arcs & dot
    qcol = hex_rgba("#422006")
    # Top hook of '?'
    pts_arc = []
    for deg in range(-150, 40, 10):
        rad = math.radians(deg)
        pts_arc.append((64 + math.cos(rad) * 11, 65 + math.sin(rad) * 9))
    for i in range(len(pts_arc) - 1):
        c.line(pts_arc[i][0], pts_arc[i][1], pts_arc[i + 1][0], pts_arc[i + 1][1], 5.5, qcol)
    c.line(pts_arc[-1][0], pts_arc[-1][1], 64, 79, 5.5, qcol)
    c.circle(64, 89, 3.8, qcol)
    c.save_png(out_path)


def generate_shelf_assets():
    # 1. Recessed warm wooden shelf compartment (220x154)
    c = Canvas(220, 154)
    # Outer shadow
    c.rounded_rect(4, 6, 212, 144, 14, (92, 61, 38, 55))
    # Outer wood frame
    c.rounded_rect(2, 2, 216, 146, 14, hex_rgba("#D9A773"), hex_rgba("#8C5A2B"), 2.4, hex_rgba("#C7925B"))
    # Inner dark recess
    c.rounded_rect(10, 10, 200, 122, 9, hex_rgba("#EADBC5"), hex_rgba("#A87644"), 1.6, hex_rgba("#DFCBB0"))
    # Top inner drop shadow inside recess
    c.rounded_rect(12, 12, 196, 18, 6, (130, 88, 52, 48))
    # Wooden shelf bottom ledge (2.5D lip)
    c.rounded_rect(6, 124, 208, 22, 7, hex_rgba("#E6BC8A"), hex_rgba("#8C5A2B"), 2.0, hex_rgba("#CFA06B"))
    # Subtle slot divider ticks
    c.line(77, 126, 77, 143, 1.6, (140, 90, 43, 95))
    c.line(143, 126, 143, 143, 1.6, (140, 90, 43, 95))
    c.save_png(os.path.join(TEX_DIR, "shelf", "shelf_cell.png"))

    # 2. Locked shelf hazard tape overlay (220x154)
    c = Canvas(220, 154)
    c.rounded_rect(10, 10, 200, 124, 10, (55, 42, 32, 150))
    # Diagonal yellow-black stripes tape bands
    for band_y in (44, 96):
        c.rounded_rect(8, band_y - 12, 204, 24, 4, hex_rgba("#FACC15"), hex_rgba("#713F12"), 1.8)
        for sx in range(16, 204, 28):
            c.polygon([
                (sx, band_y - 11), (sx + 12, band_y - 11),
                (sx + 2, band_y + 11), (sx - 10, band_y + 11),
            ], hex_rgba("#292524"))
    # Center padlock badge
    c.circle(110, 72, 28, hex_rgba("#FFFBEB"), hex_rgba("#92400E"), 2.6)
    c.rounded_rect(98, 54, 24, 20, 10, (0, 0, 0, 0), hex_rgba("#92400E"), 4.2)
    c.rounded_rect(94, 68, 32, 24, 6, hex_rgba("#F59E0B"), hex_rgba("#78350F"), 2.2)
    c.save_png(os.path.join(TEX_DIR, "shelf", "shelf_lock_tape.png"))

    # 3. Temporary sorting buffer tray (132x116)
    c = Canvas(132, 116)
    c.rounded_rect(4, 6, 124, 106, 16, (92, 61, 38, 45))
    c.rounded_rect(2, 2, 128, 106, 16, hex_rgba("#E0C39E"), hex_rgba("#8C5A2B"), 2.4, hex_rgba("#CBA67A"))
    c.rounded_rect(10, 10, 112, 84, 11, hex_rgba("#F7EFE2"), hex_rgba("#B08354"), 1.5)
    c.rounded_rect(14, 92, 104, 12, 5, hex_rgba("#F2D9B6"))
    c.save_png(os.path.join(TEX_DIR, "shelf", "buffer_tray.png"))


def generate_ui_assets():
    # Star ON & OFF
    for name, fill, border in [
        ("ui_star_on.png", hex_rgba("#FBBF24"), hex_rgba("#B45309")),
        ("ui_star_off.png", hex_rgba("#D6CFC7"), hex_rgba("#9C948B")),
    ]:
        c = Canvas(72, 72)
        c.polygon(draw_star_poly(36, 38, 30, 13.5), fill, border, 2.4)
        c.save_png(os.path.join(TEX_DIR, "ui", name))

    # Red barcode scanner laser beam (180x24)
    c = Canvas(180, 24)
    c.rounded_rect(4, 3, 172, 18, 9, (239, 68, 68, 85))
    c.rounded_rect(8, 7, 164, 10, 5, (248, 113, 113, 180))
    c.rounded_rect(12, 10, 156, 4, 2, (255, 255, 255, 245))
    c.save_png(os.path.join(TEX_DIR, "ui", "ui_laser.png"))

    # Soft sparkle particle (48x48)
    c = Canvas(48, 48)
    c.polygon(draw_star_poly(24, 24, 20, 6.5, points=4, rot=0), hex_rgba("#FEF08A"), hex_rgba("#F59E0B"), 1.4)
    c.circle(24, 24, 5, hex_rgba("#FFFFFF"))
    c.save_png(os.path.join(TEX_DIR, "ui", "ui_sparkle.png"))

    # Warm card panel (128x128 for 9-slice / scaling)
    c = Canvas(128, 128)
    c.rounded_rect(4, 4, 120, 120, 22, hex_rgba("#FFFDF8"), hex_rgba("#D6B892"), 3.2, hex_rgba("#FAF3E6"))
    c.save_png(os.path.join(TEX_DIR, "ui", "ui_panel.png"))

    # Primary & Secondary buttons (240x84)
    for name, c1, c2, border in [
        ("ui_btn_primary.png", hex_rgba("#F97316"), hex_rgba("#EA580C"), hex_rgba("#9A3412")),
        ("ui_btn_secondary.png", hex_rgba("#38BDF8"), hex_rgba("#0284C7"), hex_rgba("#075985")),
        ("ui_btn_green.png", hex_rgba("#22C55E"), hex_rgba("#16A34A"), hex_rgba("#166534")),
    ]:
        c = Canvas(240, 84)
        c.rounded_rect(4, 8, 232, 72, 22, border)
        c.rounded_rect(4, 3, 232, 70, 22, c1, border, 2.4, c2)
        c.rounded_rect(18, 10, 204, 16, 8, (255, 255, 255, 60))
        c.save_png(os.path.join(TEX_DIR, "ui", name))


PARCEL_SPECS = [
    {"id": "p01", "shape": "box",          "top": "#E8C391", "front": "#D49B5F", "grad": "#BC8145", "icon": "tape",      "tape": "#F6E4C1"},
    {"id": "p02", "shape": "pouch",        "top": "#FBC2D9", "front": "#F78FB3", "grad": "#E56B95", "icon": "shirt"},
    {"id": "p03", "shape": "envelope",     "top": "#FDE6A8", "front": "#F6CF78", "grad": "#E3B252", "icon": "seal"},
    {"id": "p04", "shape": "cooler",       "top": "#FFFFFF", "front": "#E8F4FA", "grad": "#CEE4F2", "icon": "snowflake"},
    {"id": "p05", "shape": "box",          "top": "#F87171", "front": "#E5484D", "grad": "#C43035", "icon": "fragile",   "tape": "#FEE2E2"},
    {"id": "p06", "shape": "box",          "top": "#4B5563", "front": "#2D3748", "grad": "#1A202C", "icon": "bolt",      "tape": "#F59E0B"},
    {"id": "p07", "shape": "tube",         "top": "#FDBA74", "front": "#F97316", "grad": "#D95B0E", "icon": "scroll"},
    {"id": "p08", "shape": "basket",       "top": "#86EFAC", "front": "#4ADE80", "grad": "#22A95B", "icon": "apple"},
    {"id": "p09", "shape": "pouch",        "top": "#FEF08A", "front": "#FACC15", "grad": "#EAB308", "icon": "globe"},
    {"id": "p10", "shape": "gift",         "top": "#DDD6FE", "front": "#A78BFA", "grad": "#8B5CF6", "icon": "bow"},
    {"id": "p11", "shape": "wide_book",    "top": "#60A5FA", "front": "#3B5E99", "grad": "#26406E", "icon": "book"},
    {"id": "p12", "shape": "pet_bag",      "top": "#FDE68A", "front": "#F59E0B", "grad": "#D97706", "icon": "paw"},
    {"id": "p13", "shape": "medkit",       "top": "#ECFDF5", "front": "#FFFFFF", "grad": "#E2E8F0", "icon": "cross"},
    {"id": "p14", "shape": "flower_box",   "top": "#FBCFE8", "front": "#EC4899", "grad": "#BE185D", "icon": "flower"},
    {"id": "p15", "shape": "crate",        "top": "#A3B18A", "front": "#6B7D4F", "grad": "#4E5D38", "icon": "tent"},
    {"id": "p16", "shape": "mystery_star", "top": "#6366F1", "front": "#4338CA", "grad": "#312E81", "icon": "star"},
]


# ---------------------------------------------------------------------------
# Lightweight Synthesized WAV SFX Generator
# ---------------------------------------------------------------------------

def write_wav(path, samples, sr=22050):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for s in samples:
            v = int(clamp(s, -1.0, 1.0) * 32767)
            frames.extend(struct.pack("<h", v))
        wf.writeframes(bytes(frames))


def synth_tone_sequence(notes, sr=22050, wave_type="sine"):
    """notes: list of (freq_start, freq_end, dur_sec, amp)"""
    out = []
    for f0, f1, dur, amp in notes:
        n = int(sr * dur)
        phase = 0.0
        for i in range(n):
            t = i / max(1, n - 1)
            f = f0 + (f1 - f0) * t
            phase += 2.0 * math.pi * f / sr
            env = math.sin(min(1.0, t / 0.08) * math.pi * 0.5) * ((1.0 - t) ** 1.4)
            if wave_type == "sine":
                val = math.sin(phase)
            elif wave_type == "tri":
                val = (2.0 / math.pi) * math.asin(math.sin(phase))
            else:
                val = math.sin(phase) * 0.65 + math.sin(phase * 2.0) * 0.25 + math.sin(phase * 3.0) * 0.1
            out.append(val * env * amp)
    return out


def generate_audio_assets():
    sr = 22050
    # 1. pickup: crisp upward pop
    write_wav(os.path.join(AUDIO_DIR, "pickup.wav"),
              synth_tone_sequence([(320, 620, 0.075, 0.42)], sr, "sine"), sr)

    # 2. place: warm cardboard thud
    rng = random.Random(42)
    place = []
    n = int(sr * 0.09)
    phase = 0.0
    for i in range(n):
        t = i / max(1, n - 1)
        f = 190 - 110 * t
        phase += 2.0 * math.pi * f / sr
        env = (1.0 - t) ** 2.2
        noise = (rng.random() * 2 - 1) * 0.15 * ((1.0 - t) ** 4)
        place.append((math.sin(phase) * 0.55 + noise) * env)
    write_wav(os.path.join(AUDIO_DIR, "place.wav"), place, sr)

    # 3. scan_match: authentic barcode scanner 'BEEP' + bright chime
    scan = synth_tone_sequence([
        (2100, 2100, 0.065, 0.30),
        (523.25, 523.25, 0.07, 0.35),
        (659.25, 659.25, 0.08, 0.38),
        (783.99, 783.99, 0.14, 0.40),
    ], sr, "rich")
    write_wav(os.path.join(AUDIO_DIR, "scan_match.wav"), scan, sr)

    # 4. combo_high: sparkly rising arpeggio
    combo = synth_tone_sequence([
        (2350, 2350, 0.055, 0.28),
        (659.25, 659.25, 0.06, 0.35),
        (783.99, 783.99, 0.06, 0.38),
        (1046.5, 1046.5, 0.08, 0.42),
        (1318.5, 1318.5, 0.16, 0.40),
    ], sr, "rich")
    write_wav(os.path.join(AUDIO_DIR, "combo_high.wav"), combo, sr)

    # 5. replenish: smooth slide-in
    write_wav(os.path.join(AUDIO_DIR, "replenish.wav"),
              synth_tone_sequence([(260, 460, 0.11, 0.30)], sr, "tri"), sr)

    # 6. unlock: crisp unlock / tape peel chime
    write_wav(os.path.join(AUDIO_DIR, "unlock.wav"),
              synth_tone_sequence([(587.33, 587.33, 0.07, 0.35), (880.0, 920.0, 0.15, 0.40)], sr, "rich"), sr)

    # 7. click: subtle wooden UI tap
    write_wav(os.path.join(AUDIO_DIR, "click.wav"),
              synth_tone_sequence([(640, 420, 0.04, 0.32)], sr, "sine"), sr)

    # 8. victory: cheerful 4-note fanfare
    write_wav(os.path.join(AUDIO_DIR, "victory.wav"),
              synth_tone_sequence([
                  (523.25, 523.25, 0.10, 0.38),
                  (659.25, 659.25, 0.10, 0.38),
                  (783.99, 783.99, 0.12, 0.40),
                  (1046.5, 1046.5, 0.34, 0.44),
              ], sr, "rich"), sr)

    # 9. fail: gentle descending two-tone
    write_wav(os.path.join(AUDIO_DIR, "fail.wav"),
              synth_tone_sequence([
                  (392.0, 349.23, 0.18, 0.36),
                  (311.13, 246.94, 0.30, 0.36),
              ], sr, "tri"), sr)

    # 10. tick: soft countdown tick
    write_wav(os.path.join(AUDIO_DIR, "tick.wav"),
              synth_tone_sequence([(920, 880, 0.035, 0.25)], sr, "sine"), sr)


def main():
    print("Generating 16 parcel PNG textures...")
    for spec in PARCEL_SPECS:
        out = os.path.join(TEX_DIR, "parcels", f"parcel_{spec['id']}.png")
        generate_parcel_png(spec, out)
    generate_mystery_wrap(os.path.join(TEX_DIR, "parcels", "parcel_mystery.png"))

    print("Generating shelf & UI PNG textures...")
    generate_shelf_assets()
    generate_ui_assets()

    print("Generating synthesized WAV audio assets...")
    generate_audio_assets()

    # Summary of total asset size
    total_bytes = 0
    file_count = 0
    for base in (TEX_DIR, AUDIO_DIR):
        for root, _, files in os.walk(base):
            for fn in files:
                if fn.endswith((".png", ".wav")):
                    total_bytes += os.path.getsize(os.path.join(root, fn))
                    file_count += 1
    print(f"Done! Generated {file_count} asset files, total size = {total_bytes / 1024:.1f} KB.")


if __name__ == "__main__":
    main()
