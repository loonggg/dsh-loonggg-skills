#!/usr/bin/env python3
"""Build an editable 16:9 PPTX and an HTML preview from a deck.json.

The layout vocabulary is adapted from ppt-master's moments_square layout:
cover / statement / title_content / two_column / three_row / image_center /
image_full / ending, plus stats and quote for TED-style evidence pages.
The canvas is converted from a 1:1 square to 16:9; brand colors stay in the
style themes (ted / chuizi).
"""
from __future__ import annotations

import argparse
import html
import json
import math
import os
import re
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

PX_PER_IN = 120.0
PT_PER_PX = 0.6  # 1 px at 120 px/in = 0.6 pt
SLIDE_W = 1600
SLIDE_H = 900

THEMES = {
    "ted": {
        "font": "PingFang SC Ultralight",
        "title_font": "PingFang SC",
        "title_font_pptx": "PingFang SC Ultralight",
        "dark": {
            "bg": "#000000", "bg2": "#000000", "fg": "#FFFFFF", "muted": "#D0D0D0",
            "card": "#0A0A0A", "card2": "#141414", "border": "#333333",
        },
        "light": {
            "bg": "#F5F1ED", "bg2": "#EAE2D7", "fg": "#0A0A0A", "muted": "#5E5952",
            "card": "#FFFFFF", "card2": "#F1E9DE", "border": "#DED5C8",
        },
        "accent": {"red": "#E62B1E", "blue": "#4A90E2", "amber": "#FFC107"},
    },
    "chuizi": {
        "font": "PingFang SC Ultralight",
        "title_font": "PingFang SC",
        "title_font_pptx": "PingFang SC Ultralight",
        "dark": {
            "bg": "#1A1A1A", "bg2": "#2D2D2D", "fg": "#FFFFFF", "muted": "#D0D0D0",
            "card": "#242424", "card2": "#2E2E2E", "border": "#3F3F3F",
        },
        "light": {
            "bg": "#F6F1EA", "bg2": "#E9DED1", "fg": "#141210", "muted": "#5F5A52",
            "card": "#FFFFFF", "card2": "#F0E7DC", "border": "#DCD1C3",
        },
        "accent": {"red": "#E74C3C", "blue": "#E74C3C", "amber": "#E74C3C"},
    },
}

LAYOUTS = (
    "cover", "statement", "title_content", "two_column", "three_row",
    "image_center", "image_full", "ending", "stats", "quote",
)


def rgb(value: str) -> RGBColor:
    value = value.lstrip("#")
    return RGBColor(int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16))


def esc(value) -> str:
    return html.escape("" if value is None else str(value), quote=True)


def body_lines(value) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item) for item in value if str(item).strip()]
    return [line for line in str(value).split("\n") if line.strip()]


def slide_theme(deck: dict, slide: dict) -> dict:
    style = deck["style"]
    theme = THEMES[style]
    tone = slide.get("tone", "dark")
    if style == "chuizi":
        tone = "dark"
    palette = dict(theme[tone])
    accent = slide.get("accent", "red")
    palette["accent"] = theme["accent"].get(accent, theme["accent"]["red"])
    palette["tone"] = tone
    palette["style"] = style
    palette["font"] = theme["font"]
    palette["title_font"] = theme["title_font"]
    palette["title_font_pptx"] = theme["title_font_pptx"]
    palette["display_weight"] = 300
    palette["flat"] = style == "ted"
    palette["title_weight"] = 700 if style == "ted" else 600
    return palette


# ---------------------------------------------------------------------------
# HTML renderer
# ---------------------------------------------------------------------------

def h_text(x, y, w, h, text, size, color, *, weight=400, align="left", line=1.2,
           font=None, opacity=1.0, letter=0, italic=False):
    if text is None or str(text) == "":
        return ""
    paragraphs = [esc(line) for line in str(text).split("\n")]
    inner = "<br>".join(paragraphs)
    style = (
        f"left:{x}px;top:{y}px;width:{w}px;height:{h}px;"
        f"font-size:{size}px;line-height:{line};color:{color};font-weight:100;"
        f"text-align:{align};opacity:{opacity};letter-spacing:{letter}px;"
        f"font-family:{chr(39)+esc(font)+chr(39) if font else 'inherit'};font-style:{'italic' if italic else 'normal'};"
        "white-space:normal;overflow:hidden;"
    )
    return f'<div class="t" style="{style}">{inner}</div>'


def h_rect(x, y, w, h, fill, *, stroke="none", radius=0, sw=1, opacity=1.0):
    return (
        f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;'
        f'background:{fill};border:{sw}px solid {stroke};border-radius:{radius}px;'
        f'opacity:{opacity};box-sizing:border-box"></div>'
    )


def h_line(x, y, w, color, *, sw=2):
    return h_rect(x, y, w, sw, color, radius=sw // 2)


def h_ring(x, y, size, color, *, sw=2):
    return (
        f'<div style="position:absolute;left:{x}px;top:{y}px;width:{size}px;height:{size}px;'
        f'border:{sw}px solid {color};border-radius:50%;box-sizing:border-box"></div>'
    )


def h_img(src, x, y, w, h, *, radius=0):
    return (
        f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;'
        f'overflow:hidden;border-radius:{radius}px;background:#111">'
        f'<img src="{esc(src)}" style="width:100%;height:100%;object-fit:cover;display:block">'
        "</div>"
    )


def h_header(s, p):
    kicker = s.get("kicker") or s.get("eyebrow") or ""
    return (
        h_text(96, 42, 1000, 28, kicker.upper(), 17, p["muted"], weight=600, letter=3)
        + h_text(1280, 42, 224, 28, s.get("step") or "", 15, p["accent"], align="right", weight=600)
        + h_line(96, 78, 1408, p["border"])
    )


def h_footer(s, p, index, total):
    label = s.get("footer") or ""
    return (
        h_line(96, 830, 1408, p["border"])
        + h_text(96, 844, 900, 24, label, 15, p["muted"], weight=400, letter=1)
        + h_text(1360, 844, 144, 24, f"{index + 1:02d} / {total:02d}", 15, p["muted"], align="right", weight=600)
    )


def h_decor(p):
    out = []
    x0, y0, x1, y1 = 72, 64, 1528, 836
    L = 24
    b = p["border"]
    # four corner brackets, a quiet editorial frame
    out += [
        h_rect(x0, y0, L, 2, b), h_rect(x0, y0, 2, L, b),
        h_rect(x1 - L, y0, L, 2, b), h_rect(x1 - 2, y0, 2, L, b),
        h_rect(x0, y1, L, 2, b), h_rect(x0, y1 - L, 2, L, b),
        h_rect(x1 - L, y1, L, 2, b), h_rect(x1 - 2, y1 - L, 2, L, b),
    ]
    if p["style"] == "chuizi":
        out.append(h_rect(-120, 630, 360, 360, "#2A0A08", radius=180))
        out.append(h_ring(1160, -180, 460, b, sw=1))
        out.append(h_ring(1250, -90, 280, b, sw=1))
        out.append(h_rect(1450, 120, 8, 8, p["accent"]))
    else:
        for row in range(4):
            for col in range(4):
                out.append(h_rect(1260 + col * 34, 690 + row * 34, 4, 4, b))
        out.append(h_rect(1488, 120, 8, 8, p["accent"]))
    return "".join(out)


def p_decor(slide, p):
    x0, y0, x1, y1 = 72, 64, 1528, 836
    L = 24
    b = p["border"]
    for x, y, w, h in [
        (x0, y0, L, 2), (x0, y0, 2, L),
        (x1 - L, y0, L, 2), (x1 - 2, y0, 2, L),
        (x0, y1, L, 2), (x0, y1 - L, 2, L),
        (x1 - L, y1, L, 2), (x1 - 2, y1 - L, 2, L),
    ]:
        p_rect(slide, x, y, w, h, b)
    if p["style"] == "chuizi":
        p_rect(slide, -120, 630, 360, 360, "#2A0A08", radius=180)
        p_ring(slide, 1160, -180, 460, b, sw=1)
        p_ring(slide, 1250, -90, 280, b, sw=1)
        p_rect(slide, 1450, 120, 8, 8, p["accent"])
    else:
        for row in range(4):
            for col in range(4):
                p_rect(slide, 1260 + col * 34, 690 + row * 34, 4, 4, b)
        p_rect(slide, 1488, 120, 8, 8, p["accent"])


def h_corners(x, y, w, h, color, L=20):
    return "".join([
        h_rect(x, y, L, 2, color), h_rect(x, y, 2, L, color),
        h_rect(x + w - L, y, L, 2, color), h_rect(x + w - 2, y, 2, L, color),
        h_rect(x, y + h, L, 2, color), h_rect(x, y + h - L, 2, L, color),
        h_rect(x + w - L, y + h, L, 2, color), h_rect(x + w - 2, y + h - L, 2, L, color),
    ])


def p_corners(slide, x, y, w, h, color, L=20):
    for rx, ry, rw, rh in [
        (x, y, L, 2), (x, y, 2, L),
        (x + w - L, y, L, 2), (x + w - 2, y, 2, L),
        (x, y + h, L, 2), (x, y + h - L, 2, L),
        (x + w - L, y + h, L, 2), (x + w - 2, y + h - L, 2, L),
    ]:
        p_rect(slide, rx, ry, rw, rh, color)


def stat_num(value):
    m = re.search(r"[-+]?\d*\.?\d+", str(value or ""))
    return float(m.group()) if m else 0.0


def text_lines(text, width, size):
    total = 0
    per_line = max(1.0, width / max(1.0, size))
    for part in str(text or "").split("\n"):
        units = sum(1.0 if ord(ch) > 127 else 0.55 for ch in part)
        total += max(1, math.ceil(units / per_line))
    return max(1, total)


def h_dots(x, y, cols, rows, color, gap=32, size=4):
    out = []
    for row in range(rows):
        for col in range(cols):
            out.append(h_rect(x + col * gap, y + row * gap, size, size, color))
    return "".join(out)


def h_bg_art(p, layout, index):
    out = []
    if p["style"] == "chuizi":
        pos = {
            "title_content": (1040, -170),
            "two_column": None,
            "three_row": (-140, 600),
            "stats": (1100, -180),
            "quote": (1160, 60),
            "image_center": (980, 470),
            "image_full": (980, 690),
        }.get(layout)
        if pos:
            out.append(h_rect(pos[0], pos[1], 420, 420, p["accent"], radius=210, opacity=0.06))
        if layout == "two_column":
            out.append(h_ring(20, 620, 300, p["border"], sw=1))
        if layout in ("quote", "image_center"):
            out.append(h_ring(1240, 120, 320, p["border"], sw=1))
    else:
        pos = {
            "title_content": (110, 640, 5, 3),
            "two_column": (1230, 640, 4, 3),
            "three_row": (1230, 650, 4, 3),
            "stats": (110, 670, 5, 2),
            "quote": (1230, 610, 4, 3),
            "image_center": (110, 670, 4, 2),
            "image_full": (1200, 760, 4, 2),
        }.get(layout)
        if pos:
            out.append(h_dots(pos[0], pos[1], pos[2], pos[3], p["border"]))
    if layout in ("three_row", "quote", "image_center", "stats"):
        g = {
            "three_row": (1130, 520, 300, 260, 230),
            "quote": (1070, 470, 360, 300, 260),
            "image_center": (1160, 610, 250, 210, 170),
            "stats": (1130, 610, 340, 250, 230),
        }[layout]
        out.append(h_text(g[0], g[1], g[2], g[3], f"{index + 1:02d}", g[4], p["border"], align="right", opacity=0.13, line=0.9, font=p["title_font"]))
    return "".join(out)


def p_bg_art(slide, p, layout, index):
    if p["style"] == "chuizi":
        pos = {
            "title_content": (1040, -170),
            "two_column": None,
            "three_row": (-140, 600),
            "stats": (1100, -180),
            "quote": (1160, 60),
            "image_center": (980, 470),
            "image_full": (980, 690),
        }.get(layout)
        if pos:
            p_rect(slide, pos[0], pos[1], 420, 420, "#24100D", radius=210)
        if layout == "two_column":
            p_ring(slide, 20, 620, 300, p["border"], sw=1)
        if layout in ("quote", "image_center"):
            p_ring(slide, 1240, 120, 320, p["border"], sw=1)
    else:
        pos = {
            "title_content": (110, 640, 5, 3),
            "two_column": (1230, 640, 4, 3),
            "three_row": (1230, 650, 4, 3),
            "stats": (110, 670, 5, 2),
            "quote": (1230, 610, 4, 3),
            "image_center": (110, 670, 4, 2),
            "image_full": (1200, 760, 4, 2),
        }.get(layout)
        if pos:
            for row in range(pos[3]):
                for col in range(pos[2]):
                    p_rect(slide, pos[0] + col * 32, pos[1] + row * 32, 4, 4, p["border"])
    if layout in ("three_row", "quote", "image_center", "stats"):
        g = {
            "three_row": (1130, 520, 300, 260, 230),
            "quote": (1070, 470, 360, 300, 260),
            "image_center": (1160, 610, 250, 210, 170),
            "stats": (1130, 610, 340, 250, 230),
        }[layout]
        p_text(slide, g[0], g[1], g[2], g[3], f"{index + 1:02d}", g[4], p["border"], font=p["title_font_pptx"], align=PP_ALIGN.RIGHT, line=0.9)


def h_html_slide(s, p, index, total, base):
    layout = s["layout"]
    if p["style"] == "chuizi":
        bg = "linear-gradient(135deg,#1A1A1A 0%,#2D2D2D 55%,#0D0D0D 100%)"
    else:
        bg = p["bg"]
    out = [h_rect(0, 0, SLIDE_W, SLIDE_H, bg), h_bg_art(p, layout, index)]

    if layout == "cover":
        if p["style"] == "chuizi":
            out.append(h_rect(1160, -180, 620, 620, p["accent"], radius=310, opacity=0.055))
            out.append(h_rect(-120, 630, 360, 360, "#2A0A08", radius=180))
        else:
            for row in range(3):
                for col in range(5):
                    out.append(h_rect(1230 + col * 36, 710 + row * 36, 4, 4, p["border"]))
        out.append(h_text(96, 144, 900, 28, s.get("kicker", "").upper(), 18, p["accent"], weight=700, letter=4))
        out.append(h_line(96, 188, 104, p["accent"], sw=5))
        out.append(h_text(96, 232, 1120, 300, s.get("title", ""), 92, p["fg"], weight=p["display_weight"], line=1.08, font=p["title_font"]))
        out.append(h_text(96, 556, 1080, 90, s.get("subtitle", ""), 29, p["muted"], line=1.45))
        out.append(h_rect(0, 758, SLIDE_W, 142, p["card"]))
        out.append(h_text(96, 800, 1200, 34, s.get("brand", ""), 19, p["fg"], weight=600, letter=2))
        out.append(h_text(1250, 800, 254, 34, s.get("footer", ""), 14, p["muted"], align="right", letter=2))
        if p["flat"]:
            out.append(h_rect(1120, 220, 320, 460, p["accent"]))
            out.append(h_text(1120, 404, 320, 90, s.get("mark", "01"), 62, "#FFFFFF", weight=p["display_weight"], align="center", font=p["title_font"]))
        else:
            out.append(h_ring(1120, 226, 360, p["accent"], sw=3))
            out.append(h_ring(1182, 288, 236, p["accent"], sw=1))
            out.append(h_text(1120, 410, 360, 80, s.get("mark", "01"), 58, p["accent"], weight=p["display_weight"], align="center", opacity=0.4, font=p["title_font"]))
        return "".join(out)

    if layout == "statement":
        if p["flat"]:
            out.append(h_rect(0, 0, SLIDE_W, SLIDE_H, p["accent"]))
            out.append(h_rect(1440, 220, 4, 360, "#FFFFFF", opacity=0.35))
            out.append(h_text(96, 140, 700, 28, s.get("kicker", "").upper(), 18, "#FFFFFF", weight=700, letter=4, opacity=0.85))
            out.append(h_text(96, 236, 1408, 330, s.get("title", ""), 96, "#FFFFFF", weight=p["display_weight"], line=1.12, font=p["title_font"]))
            out.append(h_text(96, 604, 1120, 120, s.get("body", ""), 30, "#FFFFFF", line=1.5, opacity=0.9))
            out.append(h_line(96, 760, 180, "#FFFFFF", sw=4))
            out.append(h_text(96, 790, 900, 30, s.get("brand", ""), 18, "#FFFFFF", weight=600, letter=2, opacity=0.8))
        else:
            out.append(h_rect(1160, -180, 620, 620, p["accent"], radius=310, opacity=0.055))
            out.append(h_ring(1210, -120, 380, p["border"], sw=1))
            line_h = max(80, text_lines(s.get("title", ""), 1200, 88) * 88 * 1.15)
            out.append(h_rect(96, 236, 8, line_h, p["accent"]))
            out.append(h_text(140, 140, 700, 28, s.get("kicker", "").upper(), 18, p["accent"], weight=600, letter=4))
            out.append(h_text(140, 236, 1200, 330, s.get("title", ""), 88, p["fg"], weight=p["display_weight"], line=1.15, font=p["title_font"]))
            out.append(h_text(140, 604, 1120, 120, s.get("body", ""), 29, p["muted"], line=1.55))
            out.append(h_line(140, 760, 180, p["accent"], sw=3))
            out.append(h_text(140, 790, 900, 30, s.get("brand", ""), 18, p["muted"], weight=600, letter=2))
        return "".join(out)

    if layout == "title_content":
        out.append(h_header(s, p))
        out.append(h_text(1200, 250, 300, 300, f"{index + 1:02d}", 170, p["border"], align="right", opacity=0.55, line=0.9, font=p["title_font"]))
        out.append(h_rect(1150, 254, 1, 430, p["border"]))
        out.append(h_text(96, 120, 1300, 110, s.get("title", ""), 58, p["fg"], weight=p["display_weight"], line=1.18, font=p["title_font"]))
        body_lines_list = body_lines(s.get("body"))
        line_h = max(80, min(430, len(body_lines_list) * 30 * 1.7))
        out.append(h_rect(96, 270, 6, line_h, p["accent"], radius=3))
        out.append(h_text(132, 270, 960, 430, "\n".join(body_lines(s.get("body"))), 30, p["fg"], line=1.7))
        out.append(h_text(96, 760, 900, 30, s.get("note", ""), 18, p["muted"], line=1.4))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    if layout == "two_column":
        out.append(h_header(s, p))
        out.append(h_rect(800, 250, 1, 500, p["border"]))
        out.append(h_rect(795, 495, 10, 10, p["accent"]))
        out.append(h_ring(770, 475, 60, p["accent"], sw=1))
        out.append(h_text(96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], weight=p["display_weight"], line=1.18, font=p["title_font"]))
        for i, key in enumerate(("left", "right")):
            side = s.get(key) or {}
            x = 96 + i * 736
            if p["flat"]:
                out.append(h_line(x, 250, 672, p["accent"], sw=4))
                out.append(h_text(x, 276, 120, 34, side.get("number", "0" + str(i + 1)), 20, p["accent"], weight=700, letter=2))
                out.append(h_text(x, 322, 600, 64, side.get("title", ""), 34, p["fg"], weight=p["display_weight"], line=1.25, font=p["title_font"]))
                out.append(h_text(x, 402, 600, 300, "\n".join(body_lines(side.get("body"))), 26, p["muted"], line=1.62))
            else:
                out.append(h_rect(x, 250, 672, 500, p["card"], stroke=p["border"], radius=24, sw=1))
                out.append(h_text(x + 36, 284, 120, 34, side.get("number", "0" + str(i + 1)), 20, p["accent"], weight=700, letter=2))
                out.append(h_text(x + 36, 330, 600, 64, side.get("title", ""), 32, p["fg"], weight=p["display_weight"], line=1.25, font=p["title_font"]))
                out.append(h_text(x + 36, 410, 600, 280, "\n".join(body_lines(side.get("body"))), 25, p["muted"], line=1.62))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    if layout == "three_row":
        out.append(h_header(s, p))
        out.append(h_text(96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], weight=p["display_weight"], line=1.18, font=p["title_font"]))
        items = (s.get("items") or [])[:3]
        for i in range(3):
            item = items[i] if i < len(items) else {}
            y = 250 + i * 180
            if p["flat"]:
                out.append(h_line(96, y + 149, 1408, p["border"], sw=1))
                out.append(h_text(96, y + 16, 80, 54, str(i + 1), 38, p["accent"], weight=700))
                out.append(h_text(196, y + 12, 420, 42, item.get("title", ""), 32, p["fg"], weight=p["display_weight"], font=p["title_font"]))
                out.append(h_text(196, y + 66, 1240, 54, item.get("body", ""), 24, p["muted"], line=1.5))
            else:
                out.append(h_rect(96, y, 1408, 150, p["card"], stroke=p["border"], radius=18, sw=1))
                out.append(h_rect(122, y + 44, 62, 62, p["accent"], radius=31, opacity=0.12))
                out.append(h_text(122, y + 50, 62, 52, str(i + 1), 30, p["accent"], weight=700, align="center"))
                out.append(h_text(214, y + 30, 420, 42, item.get("title", ""), 30, p["fg"], weight=p["display_weight"], font=p["title_font"]))
                out.append(h_text(214, y + 80, 1240, 54, item.get("body", ""), 23, p["muted"], line=1.5))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    if layout == "image_center":
        out.append(h_header(s, p))
        out.append(h_text(96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], weight=p["display_weight"], line=1.18, font=p["title_font"]))
        image = s.get("image")
        if image:
            img_src = (base / image).resolve().as_uri()
            out.append(h_img(img_src, 390, 250, 820, 440, radius=18))
        else:
            out.append(h_rect(390, 250, 820, 440, p["card"], stroke=p["border"], radius=18, sw=1))
            out.append(h_text(390, 430, 820, 50, "IMAGE", 18, p["muted"], align="center", weight=600, letter=4))
        out.append(h_corners(374, 234, 852, 472, p["border"], L=22))
        out.append(h_line(390, 702, 160, p["accent"], sw=2))
        out.append(h_text(390, 710, 820, 40, s.get("caption", ""), 19, p["muted"], align="center", line=1.4))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    if layout == "image_full":
        image = s.get("image")
        if image:
            img_src = (base / image).resolve().as_uri()
            out.append(h_img(img_src, 0, 0, SLIDE_W, 690, radius=0))
        else:
            out.append(h_rect(0, 0, SLIDE_W, 690, p["card"], radius=0))
            out.append(h_text(0, 300, SLIDE_W, 60, "FULL-BLEED IMAGE", 22, p["muted"], align="center", weight=600, letter=5))
        out.append(h_rect(0, 690, SLIDE_W, 210, p["bg"]))
        out.append(h_corners(24, 24, 1552, 642, p["border"], L=26))
        out.append(h_line(96, 690, 1408, p["accent"], sw=3))
        out.append(h_line(96, 724, 1408, p["border"]))
        out.append(h_text(96, 746, 1120, 70, s.get("title", ""), 46, p["fg"], weight=p["display_weight"], line=1.2, font=p["title_font"]))
        out.append(h_text(96, 818, 1120, 34, s.get("caption", ""), 20, p["muted"], line=1.3))
        out.append(h_text(1360, 818, 144, 24, f"{index + 1:02d} / {total:02d}", 15, p["muted"], align="right", weight=600))
        return "".join(out)

    if layout == "ending":
        if not p["flat"]:
            out.append(h_rect(1160, -180, 620, 620, p["accent"], radius=310, opacity=0.055))
            out.append(h_ring(1120, 150, 380, p["accent"], sw=2))
        else:
            out.append(h_rect(1230, 210, 220, 360, p["accent"]))
        out.append(h_text(96, 210, 1100, 300, s.get("title", ""), 90, p["fg"], weight=p["display_weight"], line=1.1, font=p["title_font"]))
        out.append(h_text(96, 540, 1120, 100, s.get("subtitle", ""), 30, p["muted"], line=1.5))
        out.append(h_line(96, 690, 180, p["accent"], sw=5))
        out.append(h_rect(0, 758, SLIDE_W, 142, p["card"]))
        out.append(h_text(96, 800, 1100, 34, s.get("brand", ""), 19, p["fg"], weight=600, letter=2))
        out.append(h_text(1250, 800, 254, 34, s.get("footer", ""), 14, p["muted"], align="right", letter=2))
        return "".join(out)

    if layout == "stats":
        out.append(h_header(s, p))
        out.append(h_text(96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], weight=p["display_weight"], line=1.18, font=p["title_font"]))
        stats = (s.get("stats") or [])[:4]
        count = max(1, len(stats))
        width = 1408 / count
        vals = [stat_num(st.get("value")) for st in stats]
        suffixes = {re.sub(r"[-+]?\d*\.?\d+", "", str(st.get("value", ""))).strip() for st in stats}
        same_unit = len(suffixes) == 1 and all(v > 0 for v in vals)
        for i, stat in enumerate(stats):
            x = 96 + i * width
            out.append(h_text(x, 290, width - 24, 120, stat.get("value", ""), 92, p["accent"], weight=p["display_weight"], line=1.0, font=p["title_font"]))
            out.append(h_line(x, 422, min(160, width - 30), p["accent"], sw=3))
            out.append(h_text(x, 446, width - 24, 40, stat.get("label", ""), 25, p["fg"], weight=700, line=1.3))
            out.append(h_text(x, 492, width - 24, 90, stat.get("note", ""), 19, p["muted"], line=1.5))
        if same_unit:
            top = max(vals) if vals and max(vals) > 0 else 1.0
            for i, stat in enumerate(stats):
                x = 96 + i * width
                bw = width - 44
                ratio = max(0.03, stat_num(stat.get("value")) / top)
                out.append(h_rect(x, 600, bw, 4, p["border"]))
                out.append(h_rect(x, 600, max(6, bw * ratio), 4, p["accent"]))
                out.append(h_rect(x + max(6, bw * ratio) - 3, 594, 6, 16, p["accent"]))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    if layout == "quote":
        out.append(h_rect(1440, 270, 4, 340, p["accent"], opacity=0.75))
        out.append(h_rect(1432, 260, 20, 4, p["accent"]))
        out.append(h_text(96, 120, 120, 180, "“", 180, p["accent"], weight=700, line=0.8))
        out.append(h_text(96, 270, 1300, 300, s.get("quote", ""), 56, p["fg"], weight=p["display_weight"], line=1.35, font=p["title_font"]))
        out.append(h_line(96, 610, 160, p["accent"], sw=4))
        out.append(h_text(96, 642, 900, 44, s.get("attribution", ""), 22, p["muted"], letter=1))
        out.append(h_footer(s, p, index, total))
        return "".join(out)

    raise ValueError(f"unknown layout: {layout}")


def build_html(deck: dict, out: Path, path_parent: Path) -> None:
    slides = deck["slides"]
    style = deck["style"]
    rendered = []
    for i, slide in enumerate(slides):
        p = slide_theme(deck, slide)
        rendered.append(
            f'<section class="slide layout-{esc(slide["layout"])}" data-index="{i}">'
            + h_html_slide(slide, p, i, len(slides), path_parent)
            + "</section>"
        )
    dots = "".join(
        f'<button class="dot{" on" if i == 0 else ""}" data-go="{i}" aria-label="第 {i + 1} 页"></button>'
        for i in range(len(slides))
    )
    css = """
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;background:#070707;overflow:hidden;font-family:'PingFang SC','Helvetica Neue',Arial,sans-serif;font-weight:100}
#stage{position:absolute;left:50%;top:50%;width:1600px;height:900px;transform:translate(-50%,-50%);transform-origin:center center}
.slide{position:absolute;inset:0;width:1600px;height:900px;overflow:hidden;opacity:0;pointer-events:none;transition:opacity .35s ease}
.slide.on{opacity:1;pointer-events:auto}
.t{position:absolute;box-sizing:border-box;overflow:hidden}
#nav{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:7px;z-index:9}
.dot{width:7px;height:7px;border-radius:50%;border:0;padding:0;background:rgba(255,255,255,.28);cursor:pointer}
.dot.on{width:22px;border-radius:9px;background:#fff}
#hint{position:fixed;right:18px;bottom:16px;color:rgba(255,255,255,.42);font:11px/1 Arial;letter-spacing:.12em;z-index:9}
@media print{#nav,#hint{display:none}body{overflow:visible}#stage{position:static;transform:none!important}}
"""
    js = """
const slides=[...document.querySelectorAll('.slide')],dots=[...document.querySelectorAll('.dot')];
let cur=0;
function show(n){cur=(n+slides.length)%slides.length;slides.forEach((s,i)=>s.classList.toggle('on',i===cur));dots.forEach((d,i)=>d.classList.toggle('on',i===cur));}
function fit(){const s=Math.min(innerWidth/1600,innerHeight/900);document.getElementById('stage').style.transform=`translate(-50%,-50%) scale(${s})`;}
addEventListener('resize',fit);addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key===' ')show(cur+1);if(e.key==='ArrowLeft')show(cur-1);if(e.key==='Home')show(0);if(e.key==='End')show(slides.length-1);});
dots.forEach(d=>d.addEventListener('click',()=>show(+d.dataset.go)));
let sx=null;addEventListener('touchstart',e=>{sx=e.touches[0].clientX;},{passive:true});addEventListener('touchend',e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>44)show(cur+(dx<0?1:-1));sx=null;},{passive:true});
fit();show(0);
"""
    page = f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(deck.get("title", "Deck"))}</title><style>{css}</style></head><body><div id="stage">{"".join(rendered)}</div><div id="nav">{dots}</div><div id="hint">← → / SPACE · {len(slides)} PAGES</div><script>{js}</script></body></html>"""
    out.write_text(page, encoding="utf-8")


# ---------------------------------------------------------------------------
# PPTX renderer
# ---------------------------------------------------------------------------

def p_text(slide, x, y, w, h, text, size, color, *, font, weight=False, align=PP_ALIGN.LEFT,
           line=1.2, opacity=1.0, letter=0, italic=False):
    if text is None or str(text) == "":
        return None
    box = slide.shapes.add_textbox(Inches(x / PX_PER_IN), Inches(y / PX_PER_IN),
                                   Inches(w / PX_PER_IN), Inches(h / PX_PER_IN))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.TOP
    lines = str(text).split("\n")
    for i, line_text in enumerate(lines):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = align
        para.line_spacing = line
        para.space_after = Pt(0)
        run = para.add_run()
        run.text = line_text
        f = run.font
        f.name = font
        f.size = Pt(size * PT_PER_PX)
        f.bold = False
        f.italic = italic
        f.color.rgb = rgb(color)
        rPr = run._r.get_or_add_rPr()
        rPr.set("lang", "zh-CN")
        # East Asian font so Chinese stays editable in the chosen face.
        ea = rPr.find(qn("a:ea"))
        if ea is None:
            ea = rPr.makeelement(qn("a:ea"), {})
            rPr.append(ea)
        ea.set("typeface", font)
        if letter:
            rPr.set("spc", str(int(letter * 10)))
    return box


def p_rect(slide, x, y, w, h, fill, *, line=None, radius=0, sw=1, opacity=1.0):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE,
        Inches(x / PX_PER_IN), Inches(y / PX_PER_IN), Inches(w / PX_PER_IN), Inches(h / PX_PER_IN),
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = rgb(fill)
    if radius:
        try:
            shape.adjustments[0] = min(0.45, radius / max(1, min(w, h)))
        except Exception:
            pass
    if line:
        shape.line.color.rgb = rgb(line)
        shape.line.width = Pt(sw * 0.75)
    else:
        shape.line.fill.background()
    return shape


def p_line(slide, x, y, w, color, *, sw=2):
    return p_rect(slide, x, y, w, max(1, sw), color, sw=sw)


def p_ring(slide, x, y, size, color, *, sw=2):
    shape = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x / PX_PER_IN), Inches(y / PX_PER_IN),
                                   Inches(size / PX_PER_IN), Inches(size / PX_PER_IN))
    shape.fill.background()
    shape.line.color.rgb = rgb(color)
    shape.line.width = Pt(sw)
    return shape


def p_img(slide, path: Path, x, y, w, h):
    if not path or not path.exists():
        return None
    try:
        iw, ih = Image.open(path).size
    except Exception:
        iw, ih = 16, 9
    pic = slide.shapes.add_picture(str(path), Inches(x / PX_PER_IN), Inches(y / PX_PER_IN),
                                   Inches(w / PX_PER_IN), Inches(h / PX_PER_IN))
    target = w / h
    actual = iw / ih
    if actual > target:
        crop = (1 - target / actual) / 2
        pic.crop_left = crop
        pic.crop_right = crop
    elif actual < target:
        crop = (1 - actual / target) / 2
        pic.crop_top = crop
        pic.crop_bottom = crop
    return pic


def p_background(slide, p, w, h):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(w / PX_PER_IN), Inches(h / PX_PER_IN))
    fill = shape.fill
    fill.gradient()
    fill.gradient_angle = 135
    stops = fill.gradient_stops
    stops[0].color.rgb = rgb(p["bg"])
    stops[0].position = 0
    stops[1].color.rgb = rgb(p["bg2"])
    stops[1].position = 1
    shape.line.fill.background()
    # python-pptx creates two stops for the default gradient; add a soft accent glow in HTML only.
    return shape


def p_header(slide, s, p):
    p_text(slide, 96, 42, 1000, 28, (s.get("kicker") or "").upper(), 17, p["muted"], font=p["font"], weight=True, letter=3)
    p_text(slide, 1280, 42, 224, 28, s.get("step") or "", 15, p["accent"], font=p["font"], weight=True, align=PP_ALIGN.RIGHT)
    p_line(slide, 96, 78, 1408, p["border"])


def p_footer(slide, s, p, index, total):
    p_line(slide, 96, 830, 1408, p["border"])
    p_text(slide, 96, 844, 900, 24, s.get("footer") or "", 15, p["muted"], font=p["font"], letter=1)
    p_text(slide, 1360, 844, 144, 24, f"{index + 1:02d} / {total:02d}", 15, p["muted"], font=p["font"], weight=True, align=PP_ALIGN.RIGHT)


def p_slide(prs, s, p, index, total, base: Path):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    p_background(slide, p, SLIDE_W, SLIDE_H)
    layout = s["layout"]
    p_bg_art(slide, p, layout, index)

    if layout == "cover":
        if p["style"] == "chuizi":
            p_rect(slide, 1160, -180, 620, 620, "#2A0A08", radius=310)
            p_rect(slide, -120, 630, 360, 360, "#2A0A08", radius=180)
        else:
            for row in range(3):
                for col in range(5):
                    p_rect(slide, 1230 + col * 36, 710 + row * 36, 4, 4, p["border"])
        p_text(slide, 96, 144, 900, 28, (s.get("kicker") or "").upper(), 18, p["accent"], font=p["font"], weight=True, letter=4)
        p_line(slide, 96, 188, 104, p["accent"], sw=5)
        p_text(slide, 96, 232, 1120, 300, s.get("title", ""), 92, p["fg"], font=p["title_font_pptx"], weight=False, line=1.08)
        p_text(slide, 96, 556, 1080, 90, s.get("subtitle", ""), 29, p["muted"], font=p["font"], line=1.45)
        p_rect(slide, 0, 758, SLIDE_W, 142, p["card"])
        p_text(slide, 96, 800, 1200, 34, s.get("brand", ""), 19, p["fg"], font=p["font"], weight=True, letter=2)
        p_text(slide, 1250, 800, 254, 34, s.get("footer", ""), 14, p["muted"], font=p["font"], align=PP_ALIGN.RIGHT, letter=2)
        if p["flat"]:
            p_rect(slide, 1120, 220, 320, 460, p["accent"])
            p_text(slide, 1120, 404, 320, 90, s.get("mark", "01"), 62, "#FFFFFF", font=p["title_font_pptx"], weight=False, align=PP_ALIGN.CENTER)
        else:
            p_ring(slide, 1120, 226, 360, p["accent"], sw=3)
            p_ring(slide, 1182, 288, 236, p["accent"], sw=1)
            p_text(slide, 1120, 410, 360, 80, s.get("mark", "01"), 58, p["accent"], font=p["title_font_pptx"], weight=False, align=PP_ALIGN.CENTER)
    elif layout == "statement":
        if p["flat"]:
            p_rect(slide, 0, 0, SLIDE_W, SLIDE_H, p["accent"])
            p_rect(slide, 1440, 220, 4, 360, "#FFFFFF")
            p_text(slide, 96, 140, 700, 28, (s.get("kicker") or "").upper(), 18, "#FFFFFF", font=p["font"], weight=True, letter=4)
            p_text(slide, 96, 236, 1408, 330, s.get("title", ""), 96, "#FFFFFF", font=p["title_font_pptx"], weight=False, line=1.12)
            p_text(slide, 96, 604, 1120, 120, s.get("body", ""), 30, "#FFFFFF", font=p["font"], line=1.5)
            p_line(slide, 96, 760, 180, "#FFFFFF", sw=4)
            p_text(slide, 96, 790, 900, 30, s.get("brand", ""), 18, "#FFFFFF", font=p["font"], weight=True, letter=2)
        else:
            p_rect(slide, 1160, -180, 620, 620, "#2A0A08", radius=310)
            p_ring(slide, 1210, -120, 380, p["border"], sw=1)
            line_h = max(80, text_lines(s.get("title", ""), 1200, 88) * 88 * 1.15)
            p_rect(slide, 96, 236, 8, line_h, p["accent"])
            p_text(slide, 140, 140, 700, 28, (s.get("kicker") or "").upper(), 18, p["accent"], font=p["font"], weight=True, letter=4)
            p_text(slide, 140, 236, 1200, 330, s.get("title", ""), 88, p["fg"], font=p["title_font_pptx"], weight=False, line=1.15)
            p_text(slide, 140, 604, 1120, 120, s.get("body", ""), 29, p["muted"], font=p["font"], line=1.55)
            p_line(slide, 140, 760, 180, p["accent"], sw=3)
            p_text(slide, 140, 790, 900, 30, s.get("brand", ""), 18, p["muted"], font=p["font"], weight=True, letter=2)
    elif layout == "title_content":
        p_header(slide, s, p)
        p_text(slide, 1200, 250, 300, 300, f"{index + 1:02d}", 170, p["border"], font=p["title_font_pptx"], align=PP_ALIGN.RIGHT, line=0.9)
        p_rect(slide, 1150, 254, 1, 430, p["border"])
        p_text(slide, 96, 120, 1300, 110, s.get("title", ""), 58, p["fg"], font=p["title_font_pptx"], weight=False, line=1.18)
        body_lines_list = body_lines(s.get("body"))
        line_h = max(80, min(430, len(body_lines_list) * 30 * 1.7))
        p_rect(slide, 96, 270, 6, line_h, p["accent"], radius=3)
        p_text(slide, 132, 270, 960, 430, "\n".join(body_lines(s.get("body"))), 30, p["fg"], font=p["font"], line=1.7)
        p_text(slide, 96, 760, 900, 30, s.get("note", ""), 18, p["muted"], font=p["font"], line=1.4)
        p_footer(slide, s, p, index, total)
    elif layout == "two_column":
        p_header(slide, s, p)
        p_rect(slide, 800, 250, 1, 500, p["border"])
        p_rect(slide, 795, 495, 10, 10, p["accent"])
        p_ring(slide, 770, 475, 60, p["accent"], sw=1)
        p_text(slide, 96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], font=p["title_font_pptx"], weight=False, line=1.18)
        for i, key in enumerate(("left", "right")):
            side = s.get(key) or {}
            x = 96 + i * 736
            if p["flat"]:
                p_line(slide, x, 250, 672, p["accent"], sw=4)
                p_text(slide, x, 276, 120, 34, side.get("number", "0" + str(i + 1)), 20, p["accent"], font=p["font"], weight=True, letter=2)
                p_text(slide, x, 322, 600, 64, side.get("title", ""), 34, p["fg"], font=p["title_font_pptx"], weight=False, line=1.25)
                p_text(slide, x, 402, 600, 300, "\n".join(body_lines(side.get("body"))), 26, p["muted"], font=p["font"], line=1.62)
            else:
                p_rect(slide, x, 250, 672, 500, p["card"], line=p["border"], radius=24, sw=1)
                p_text(slide, x + 36, 284, 120, 34, side.get("number", "0" + str(i + 1)), 20, p["accent"], font=p["font"], weight=True, letter=2)
                p_text(slide, x + 36, 330, 600, 64, side.get("title", ""), 32, p["fg"], font=p["title_font_pptx"], weight=False, line=1.25)
                p_text(slide, x + 36, 410, 600, 280, "\n".join(body_lines(side.get("body"))), 25, p["muted"], font=p["font"], line=1.62)
        p_footer(slide, s, p, index, total)
    elif layout == "three_row":
        p_header(slide, s, p)
        p_text(slide, 96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], font=p["title_font_pptx"], weight=False, line=1.18)
        items = (s.get("items") or [])[:3]
        for i in range(3):
            item = items[i] if i < len(items) else {}
            y = 250 + i * 180
            if p["flat"]:
                p_line(slide, 96, y + 149, 1408, p["border"], sw=1)
                p_text(slide, 96, y + 16, 80, 54, str(i + 1), 38, p["accent"], font=p["font"], weight=True)
                p_text(slide, 196, y + 12, 420, 42, item.get("title", ""), 32, p["fg"], font=p["title_font_pptx"], weight=False)
                p_text(slide, 196, y + 66, 1240, 54, item.get("body", ""), 24, p["muted"], font=p["font"], line=1.5)
            else:
                p_rect(slide, 96, y, 1408, 150, p["card"], line=p["border"], radius=18, sw=1)
                p_rect(slide, 122, y + 44, 62, 62, p["accent"], radius=31)
                p_text(slide, 122, y + 50, 62, 52, str(i + 1), 30, "#FFFFFF", font=p["font"], weight=True, align=PP_ALIGN.CENTER)
                p_text(slide, 214, y + 30, 420, 42, item.get("title", ""), 30, p["fg"], font=p["title_font_pptx"], weight=False)
                p_text(slide, 214, y + 80, 1240, 54, item.get("body", ""), 23, p["muted"], font=p["font"], line=1.5)
        p_footer(slide, s, p, index, total)
    elif layout == "image_center":
        p_header(slide, s, p)
        p_text(slide, 96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], font=p["title_font_pptx"], weight=False, line=1.18)
        image = s.get("image")
        img_path = (base / image).resolve() if image else None
        if img_path and p_img(slide, img_path, 390, 250, 820, 440) is None:
            img_path = None
        if not img_path:
            p_rect(slide, 390, 250, 820, 440, p["card"], line=p["border"], radius=18, sw=1)
            p_text(slide, 390, 430, 820, 50, "IMAGE", 18, p["muted"], font=p["font"], weight=True, align=PP_ALIGN.CENTER, letter=4)
        p_corners(slide, 374, 234, 852, 472, p["border"], L=22)
        p_line(slide, 390, 702, 160, p["accent"], sw=2)
        p_text(slide, 390, 710, 820, 40, s.get("caption", ""), 19, p["muted"], font=p["font"], align=PP_ALIGN.CENTER, line=1.4)
        p_footer(slide, s, p, index, total)
    elif layout == "image_full":
        image = s.get("image")
        img_path = (base / image).resolve() if image else None
        if img_path and p_img(slide, img_path, 0, 0, SLIDE_W, 690) is None:
            img_path = None
        if not img_path:
            p_rect(slide, 0, 0, SLIDE_W, 690, p["card"])
            p_text(slide, 0, 300, SLIDE_W, 60, "FULL-BLEED IMAGE", 22, p["muted"], font=p["font"], weight=True, align=PP_ALIGN.CENTER, letter=5)
        p_rect(slide, 0, 690, SLIDE_W, 210, p["bg"])
        p_corners(slide, 24, 24, 1552, 642, p["border"], L=26)
        p_line(slide, 96, 690, 1408, p["accent"], sw=3)
        p_line(slide, 96, 724, 1408, p["border"])
        p_text(slide, 96, 746, 1120, 70, s.get("title", ""), 46, p["fg"], font=p["title_font_pptx"], weight=False, line=1.2)
        p_text(slide, 96, 818, 1120, 34, s.get("caption", ""), 20, p["muted"], font=p["font"], line=1.3)
        p_text(slide, 1360, 818, 144, 24, f"{index + 1:02d} / {total:02d}", 15, p["muted"], font=p["font"], weight=True, align=PP_ALIGN.RIGHT)
    elif layout == "ending":
        if not p["flat"]:
            p_rect(slide, 1160, -180, 620, 620, "#2A0A08", radius=310)
            p_ring(slide, 1120, 150, 380, p["accent"], sw=2)
        else:
            p_rect(slide, 1230, 210, 220, 360, p["accent"])
        p_text(slide, 96, 210, 1100, 300, s.get("title", ""), 90, p["fg"], font=p["title_font_pptx"], weight=False, line=1.1)
        p_text(slide, 96, 540, 1120, 100, s.get("subtitle", ""), 30, p["muted"], font=p["font"], line=1.5)
        p_line(slide, 96, 690, 180, p["accent"], sw=5)
        p_rect(slide, 0, 758, SLIDE_W, 142, p["card"])
        p_text(slide, 96, 800, 1100, 34, s.get("brand", ""), 19, p["fg"], font=p["font"], weight=True, letter=2)
        p_text(slide, 1250, 800, 254, 34, s.get("footer", ""), 14, p["muted"], font=p["font"], align=PP_ALIGN.RIGHT, letter=2)
    elif layout == "stats":
        p_header(slide, s, p)
        p_text(slide, 96, 120, 1300, 100, s.get("title", ""), 54, p["fg"], font=p["title_font_pptx"], weight=False, line=1.18)
        stats = (s.get("stats") or [])[:4]
        count = max(1, len(stats))
        width = 1408 / count
        vals = [stat_num(st.get("value")) for st in stats]
        suffixes = {re.sub(r"[-+]?\d*\.?\d+", "", str(st.get("value", ""))).strip() for st in stats}
        same_unit = len(suffixes) == 1 and all(v > 0 for v in vals)
        for i, stat in enumerate(stats):
            x = 96 + i * width
            p_text(slide, x, 290, width - 24, 120, stat.get("value", ""), 92, p["accent"], font=p["title_font_pptx"], weight=False, line=1.0)
            p_line(slide, x, 422, min(160, width - 30), p["accent"], sw=3)
            p_text(slide, x, 446, width - 24, 40, stat.get("label", ""), 25, p["fg"], font=p["font"], weight=True, line=1.3)
            p_text(slide, x, 492, width - 24, 90, stat.get("note", ""), 19, p["muted"], font=p["font"], line=1.5)
        if same_unit:
            top = max(vals) if vals and max(vals) > 0 else 1.0
            for i, stat in enumerate(stats):
                x = 96 + i * width
                bw = width - 44
                ratio = max(0.03, stat_num(stat.get("value")) / top)
                p_rect(slide, x, 600, bw, 4, p["border"])
                p_rect(slide, x, 600, max(6, bw * ratio), 4, p["accent"])
                p_rect(slide, x + max(6, bw * ratio) - 3, 594, 6, 16, p["accent"])
        p_footer(slide, s, p, index, total)
    elif layout == "quote":
        p_rect(slide, 1440, 270, 4, 340, p["accent"])
        p_rect(slide, 1432, 260, 20, 4, p["accent"])
        p_text(slide, 96, 120, 120, 180, "“", 180, p["accent"], font=p["font"], weight=True, line=0.8)
        p_text(slide, 96, 270, 1300, 300, s.get("quote", ""), 56, p["fg"], font=p["title_font_pptx"], weight=False, line=1.35)
        p_line(slide, 96, 610, 160, p["accent"], sw=4)
        p_text(slide, 96, 642, 900, 44, s.get("attribution", ""), 22, p["muted"], font=p["font"], letter=1)
        p_footer(slide, s, p, index, total)
    else:
        raise ValueError(f"unknown layout: {layout}")


def build_pptx(deck: dict, out: Path, base: Path) -> None:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    slides = deck["slides"]
    for i, slide in enumerate(slides):
        p_slide(prs, slide, slide_theme(deck, slide), i, len(slides), base)
    prs.save(str(out))


def main() -> None:
    ap = argparse.ArgumentParser(description="Build editable PPTX + HTML from deck.json")
    ap.add_argument("deck")
    ap.add_argument("--out", required=True, help="output base path, e.g. out/deck")
    ap.add_argument("--style", choices=sorted(THEMES), help="ted or chuizi (defaults to deck.style)")
    ap.add_argument("--pptx-only", action="store_true")
    ap.add_argument("--html-only", action="store_true")
    args = ap.parse_args()
    path = Path(args.deck).expanduser().resolve()
    deck = json.loads(path.read_text(encoding="utf-8"))
    style = args.style or deck.get("style")
    if style not in THEMES:
        raise SystemExit("deck.style must be ted or chuizi; or pass --style")
    deck["style"] = style
    if not deck.get("slides"):
        raise SystemExit("deck has no slides")
    for i, slide in enumerate(deck["slides"], 1):
        if slide.get("layout") not in LAYOUTS:
            raise SystemExit(f"slide {i}: unknown layout {slide.get('layout')!r}; use {', '.join(LAYOUTS)}")
    out = Path(args.out).expanduser().resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    if not args.pptx_only:
        build_html(deck, out.with_suffix(".html"), path.parent)
        print(f"HTML  {out.with_suffix('.html')}")
    if not args.html_only:
        build_pptx(deck, out.with_suffix(".pptx"), path.parent)
        print(f"PPTX  {out.with_suffix('.pptx')}")


if __name__ == "__main__":
    main()
