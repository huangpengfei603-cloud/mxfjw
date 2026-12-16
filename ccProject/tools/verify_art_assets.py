#!/usr/bin/env python3
"""
Zero-dependency Art Asset Validator for Express Sort (驿站大整理).
Validates all P0 (and reports P1) PNG textures against docs/ART_ASSET_MANIFEST.md:
  - File existence & valid PNG signature
  - Color type supports transparency (RGBA=6 or Palette+tRNS)
  - Dimensions match allowed 1x/2x aspect ratio
  - Corner pixels transparent (catches accidental opaque/white backgrounds)
  - Individual file size & total WeChat MiniGame bundle budget
"""

import os
import struct
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(ROOT, "assets", "resources", "textures")

# (rel_path_under_textures, allowed_aspect_ratio, min_w, max_kb, check_transparent_corners)
P0_SPECS = [
    *[
        (f"parcels/parcel_p{i:02d}.png", 1.0, 128, 60, True)
        for i in range(1, 17)
    ],
    ("parcels/parcel_mystery.png", 1.0, 128, 60, True),
    ("shelf/shelf_cell.png", 220 / 154, 200, 80, True),
    ("shelf/shelf_lock_tape.png", 220 / 154, 200, 80, True),
    ("shelf/buffer_tray.png", 132 / 116, 120, 60, True),
    ("ui/ui_star_on.png", 1.0, 64, 30, True),
    ("ui/ui_star_off.png", 1.0, 64, 30, True),
    ("ui/ui_laser.png", 180 / 24, 160, 30, True),
    ("ui/ui_sparkle.png", 1.0, 48, 25, True),
    ("ui/ui_panel.png", 1.0, 128, 45, True),
    ("ui/ui_btn_primary.png", 240 / 84, 200, 50, True),
    ("ui/ui_btn_secondary.png", 240 / 84, 200, 50, True),
    ("ui/ui_btn_green.png", 240 / 84, 200, 50, True),
]

P1_PATHS = [
    "bg/bg_station_home.png",
    "bg/bg_station_game.png",
    "bg/home_title_banner.png",
    "ui/icon_prop_undo.png",
    "ui/icon_prop_shuffle.png",
    "ui/icon_prop_autopack.png",
    "ui/icon_prop_addtime.png",
    "ui/icon_pause.png",
    "ui/icon_codex.png",
    "ui/icon_timer.png",
    "ui/icon_ad_video.png",
    "ui/icon_hand_pointer.png",
    "ui/mascot_happy.png",
    "ui/mascot_sweat.png",
]

P2_PATHS = [
    "ui/badge_boss.png",
    "ui/badge_rush.png",
    "ui/badge_bonus.png",
    "ui/badge_theme.png",
    "bg/chapter_banner_1.png",
    "bg/chapter_banner_2.png",
    "bg/chapter_banner_3.png",
    "bg/chapter_banner_4.png",
    "bg/chapter_banner_5.png",
    "bg/chapter_banner_6.png",
    "bg/bg_station_night.png",
    "bg/bg_station_rain.png",
    "ui/ui_btn_cream.png",
    "ui/ui_btn_close.png",
    "ui/icon_lock_small.png",
    "ui/icon_sfx_on.png",
    "ui/icon_sfx_off.png",
    "ui/icon_vibrate_on.png",
    "ui/icon_vibrate_off.png",
    "ui/icon_combo_fire.png",
    "ui/ui_title_ribbon.png",
    "shelf/shelf_cabinet_frame.png",
    "ui/fx_sealed_box.png",
    "ui/fx_tape_rip.png",
    "ui/mascot_loading.png",
]

P3_PATHS = [
    "ui/home_hero_counter.png",
    "ui/icon_cat_coin.png",
    "ui/ui_circle_btn.png",
    "ui/home_bottom_dock.png",
    "ui/icon_nav_levels.png",
    "ui/icon_nav_rank.png",
    "ui/icon_nav_codex.png",
]


def inspect_png(path):
    """Returns (w, h, color_type, has_trns, corner_alphas) for an 8-bit PNG."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("Not a valid PNG signature")

    pos = 8
    w = h = bit_depth = color_type = 0
    has_trns = False
    idat = bytearray()
    while pos < len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        tag = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if tag == b"IHDR":
            w, h, bit_depth, color_type = struct.unpack(">IIBB", chunk[:10])
        elif tag == b"tRNS":
            has_trns = True
        elif tag == b"IDAT":
            idat.extend(chunk)
        elif tag == b"IEND":
            break

    corner_alphas = None
    # Decode raw scanlines for RGBA (color_type == 6, bit_depth == 8) to inspect corner alpha
    if color_type == 6 and bit_depth == 8:
        raw = zlib.decompress(bytes(idat))
        bpp = 4
        stride = w * bpp
        prev = bytearray(stride)
        first_row = None
        last_row = None
        idx = 0
        for row_i in range(h):
            flt = raw[idx]
            idx += 1
            cur = bytearray(raw[idx : idx + stride])
            idx += stride
            if flt == 1:  # Sub
                for i in range(bpp, stride):
                    cur[i] = (cur[i] + cur[i - bpp]) & 0xFF
            elif flt == 2:  # Up
                for i in range(stride):
                    cur[i] = (cur[i] + prev[i]) & 0xFF
            elif flt == 3:  # Average
                for i in range(stride):
                    a = cur[i - bpp] if i >= bpp else 0
                    cur[i] = (cur[i] + ((a + prev[i]) >> 1)) & 0xFF
            elif flt == 4:  # Paeth
                for i in range(stride):
                    a = cur[i - bpp] if i >= bpp else 0
                    b = prev[i]
                    c = prev[i - bpp] if i >= bpp else 0
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                    cur[i] = (cur[i] + pr) & 0xFF
            if row_i == 0:
                first_row = bytes(cur)
            if row_i == h - 1:
                last_row = bytes(cur)
            prev = cur
        if first_row and last_row:
            corner_alphas = [
                first_row[3],
                first_row[(w - 1) * 4 + 3],
                last_row[3],
                last_row[(w - 1) * 4 + 3],
            ]

    return w, h, color_type, has_trns, corner_alphas


def main():
    errors = []
    warnings = []
    total_bytes = 0

    print("=== P0 Art Assets Check (28 required textures) ===")
    for rel, expected_ratio, min_w, max_kb, need_alpha_corners in P0_SPECS:
        full = os.path.join(TEX_DIR, rel)
        if not os.path.isfile(full):
            errors.append(f"[MISSING] {rel}")
            continue
        size_bytes = os.path.getsize(full)
        total_bytes += size_bytes
        size_kb = size_bytes / 1024.0

        try:
            w, h, ctype, has_trns, corners = inspect_png(full)
        except Exception as exc:
            errors.append(f"[CORRUPT] {rel}: {exc}")
            continue

        if ctype not in (6, 4) and not (ctype == 3 and has_trns):
            errors.append(f"[NO ALPHA] {rel}: color_type={ctype} (must be RGBA PNG with transparent background)")

        if w < min_w:
            warnings.append(f"[LOW RES] {rel}: {w}x{h} (recommended >= {min_w}px width)")

        ratio = w / max(1, h)
        if abs(ratio - expected_ratio) / expected_ratio > 0.08:
            errors.append(f"[ASPECT] {rel}: {w}x{h} (ratio {ratio:.2f}, expected ~{expected_ratio:.2f})")

        if need_alpha_corners and corners is not None:
            if any(a > 20 for a in corners):
                errors.append(f"[OPAQUE BG] {rel}: corner alphas={corners} (must have transparent background)")

        if size_kb > max_kb:
            warnings.append(f"[SIZE] {rel}: {size_kb:.1f} KB exceeds soft budget {max_kb} KB")

    total_kb = total_bytes / 1024.0
    print(f"P0 checked: {len(P0_SPECS)} files | Total size: {total_kb:.1f} KB (budget <= 1200 KB)")
    if total_kb > 1200:
        warnings.append(f"[BUDGET] Total P0 texture size {total_kb:.1f} KB exceeds 1200 KB budget")

    p1_present = [rel for rel in P1_PATHS if os.path.isfile(os.path.join(TEX_DIR, rel))]
    p2_present = [rel for rel in P2_PATHS if os.path.isfile(os.path.join(TEX_DIR, rel))]
    p3_present = [rel for rel in P3_PATHS if os.path.isfile(os.path.join(TEX_DIR, rel))]
    print(f"P1 optional assets present: {len(p1_present)} / {len(P1_PATHS)}")
    print(f"P2 supplement assets present: {len(p2_present)} / {len(P2_PATHS)}")
    print(f"P3 home redesign assets present: {len(p3_present)} / {len(P3_PATHS)}")

    if warnings:
        print("\nWarnings:")
        for w in warnings:
            print("  WARN:", w)

    if errors:
        print("\nErrors:")
        for e in errors:
            print("  ERR :", e)
        sys.exit(1)

    print("\nART ASSET VALIDATION PASSED: 0 ERRORS!")


if __name__ == "__main__":
    main()
