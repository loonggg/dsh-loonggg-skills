#!/usr/bin/env python3
"""xhs-poster 图文混排素材预处理：下载图片 / GIF 抽帧 / 建议图宽。

用法:
    python3 media.py <输出目录> <URL 或本地路径> ...

示例:
    python3 media.py assets "https://cdn.example.com/a.png" "https://cdn.example.com/b.gif" ./local.jpg

行为:
  * 远程图用 urllib 下载（带 UA，60s 超时），并校验返回的确实是图片（不是 HTML 错误页）
  * GIF 抽帧：默认取倒数第 3 帧（第 0 帧常是空画板 / 白屏），存 <stem>_frame.png
  * 单边 > 2400px 自动缩放，控制 PDF 体积
  * 打印每个素材的实际像素尺寸、宽高比、建议图宽档位，以及可直接粘进 HTML 的 <figure> 片段

图宽档位来自 references/design.md「插图规范」：宽图满栏 100%，接近 4:3 的成对图 86%，
竖长图按高度上限反推。这只是起点——真实分页要按 build.py 打印的留白再调。
"""
import re
import sys
import urllib.request
from pathlib import Path

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
MEASURE_PX = 928      # 版心宽 = 1080 - 76*2
MAX_SIDE = 2400       # 单边超过就缩，避免 PDF 过大
TALL_TARGET_H = 900   # 竖长图的高度上限（px）


def sniff(data: bytes) -> str:
    """靠魔数判断真实格式，别信 URL 后缀。"""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if data[:2] == b"\xff\xd8":
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return "bin"


def download(url: str, out_dir: Path, stem: str) -> Path:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        ctype = (r.headers.get("Content-Type") or "").lower()
        data = r.read()
    if not data:
        raise RuntimeError("空响应")
    head = data[:64].lstrip().lower()
    if head.startswith(b"<!doctype") or head.startswith(b"<html"):
        raise RuntimeError("返回 HTML（多半是错误页/防盗链），不是图片")
    if ctype and not (ctype.startswith("image/") or ctype.startswith("application/octet-stream")):
        raise RuntimeError(f"Content-Type={ctype}，不像图片")
    kind = sniff(data)
    if kind == "bin":
        raise RuntimeError("无法识别图片格式")
    path = out_dir / f"{stem}.{kind}"
    path.write_bytes(data)
    return path


def load_size(path: Path):
    try:
        from PIL import Image
        with Image.open(path) as im:
            return im.size
    except Exception:
        import pymupdf
        px = pymupdf.Pixmap(str(path))
        return px.width, px.height


def shrink(path: Path, max_side: int = MAX_SIDE) -> bool:
    w, h = load_size(path)
    if max(w, h) <= max_side:
        return False
    from PIL import Image
    im = Image.open(path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA")
    s = max_side / max(w, h)
    im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    im.save(path, optimize=True)
    return True


def gif_frame(path: Path, pick: int = -3):
    """GIF 抽帧：默认倒数第 3 帧（动画基本走完，但通常还在完整状态）。"""
    try:
        from PIL import Image, ImageSequence
    except ImportError:
        raise SystemExit("抽 GIF 帧需要 Pillow：pip install pillow")
    im = Image.open(path)
    frames = [f.convert("RGB").copy() for f in ImageSequence.Iterator(im)]
    idx = max(0, len(frames) + pick) if pick < 0 else min(pick, len(frames) - 1)
    out = path.with_name(path.stem + "_frame.png")
    frames[idx].save(out)
    path.unlink(missing_ok=True)
    return out, len(frames), idx


def suggest(aspect: float):
    """按宽高比给一个起始宽度档位（百分比）。"""
    if aspect < 1.05:
        css_w = TALL_TARGET_H * aspect
        pct = max(55, min(100, round(css_w / MEASURE_PX * 100)))
        return pct, f"竖长图，按高≈{TALL_TARGET_H}px 反推宽 ≈{round(css_w)}px"
    if aspect >= 1.5:
        return 100, "宽图（截图/成品图），满栏"
    return 86, "接近 4:3，按 86% 成对排（同组必须同宽）"


def figure_snippet(path: Path, pct: int) -> str:
    src = f"assets/{path.name}"
    if pct >= 100:
        return f'<figure>\n  <img src="{src}" alt="">\n</figure>'
    return (f'<figure style="width:{pct}%; margin-left:auto; margin-right:auto;">\n'
            f'  <img src="{src}" alt="">\n</figure>')


def main(argv) -> int:
    if len(argv) < 3:
        print(__doc__)
        return 2
    out_dir = Path(argv[1]).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    rows, snippets, total_px = [], [], 0
    for i, src in enumerate(argv[2:], 1):
        src = src.strip().strip('"').strip("'")
        stem = f"{i:02d}"
        try:
            if re.match(r"^https?://", src):
                path = download(src, out_dir, stem)
            else:
                path = Path(src).expanduser().resolve()
                if not path.exists():
                    raise RuntimeError("文件不存在")
        except Exception as e:
            print(f"[FAIL] {src[:72]}  ->  {e}")
            continue

        note = ""
        try:
            if path.suffix.lower() == ".gif":
                path, n, idx = gif_frame(path)
                note = f"GIF {n} 帧 → 取第 {idx + 1} 帧"
            if shrink(path):
                note = (note + "；" if note else "") + f"缩到 {MAX_SIDE}px 内"
            w, h = load_size(path)
        except Exception as e:
            print(f"[FAIL] {path.name}  ->  {e}")
            continue

        aspect = w / h
        pct, why = suggest(aspect)
        css_h = MEASURE_PX * pct / 100 / aspect
        total_px += css_h
        rows.append((path.name, w, h, aspect, pct, css_h, note))
        snippets.append(figure_snippet(path, pct))

    if not rows:
        print("没有成功的素材")
        return 1

    print(f"\n素材清单（输出目录：{out_dir}）")
    print(f"{'文件':<22}{'像素':>13}{'宽高比':>8}{'图宽':>7}{'版心高':>9}  说明")
    for name, w, h, aspect, pct, css_h, note in rows:
        print(f"{name:<22}{f'{w}×{h}':>13}{aspect:>7.2f}{f'{pct}%':>7}{round(css_h):>8}px  {note}")
    print(f"\n合计图高 ≈ {round(total_px)}px（≈{total_px / 1280:.1f} 个整页；页面正文区 1280px）")
    print("\n可直接粘进 HTML 的片段：\n")
    print("\n".join(snippets))
    print("\n下一步：排完跑 build.py，看它打印的每页底部留白，再回来调 width（见 SKILL.md 图文混排一节）。")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
