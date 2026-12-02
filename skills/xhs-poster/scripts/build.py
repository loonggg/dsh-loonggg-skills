#!/usr/bin/env python3
"""xhs-poster 渲染脚本：HTML -> PDF(3:4) -> 逐页 PNG

用法: python3 build.py <input.html> [output_dir]

自动探测装了 weasyprint + pymupdf 的 Python 解释器（系统 python 可能缺 gobject），
渲染 PDF，导出 1080×1440 PNG，并校验页面尺寸是否为 810x1080pt（1080x1440px, 3:4）。
"""
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

DPI = 96
EXPECT_PT = (810.0, 1080.0)  # 1080x1440 px * 0.75

SKILL_FONTS = Path(__file__).resolve().parent.parent / "assets" / "fonts"
FONT_CANDIDATES = [
    SKILL_FONTS,                                    # skill 自带（优先）
    Path.home() / ".local/share/fonts/kami",        # kami 安装的字体
    Path.home() / "Library/Fonts",                  # macOS 用户字体
]


def find_font(weight: str):
    """返回仓耳今楷 TTF 路径；任何候选目录找到即用，找不到返回 None。"""
    name = f"TsangerJinKai02-W{weight}.ttf"
    for d in FONT_CANDIDATES:
        p = d / name
        if p.exists():
            return str(p)
    return None


def inject_fonts(html_path: Path) -> bool:
    """把 {{FONT_W04}} / {{FONT_W05}} 槽位替换为探测到的绝对路径。

    找不到字体时移除 @font-face 块，让系统回退链（思源宋体/Songti SC）接管。
    就地写回 HTML（渲染用副本思路太绕；槽位替换是幂等的）。
    返回是否找到了字体。
    """
    text = html_path.read_text(encoding="utf-8")
    w04, w05 = find_font("04"), find_font("05")
    if w04 and w05:
        text = text.replace("{{FONT_W04}}", w04).replace("{{FONT_W05}}", w05)
        found = True
    else:
        # 移除两个 @font-face 块（从 '@font-face' 到对应 '}' 闭合）
        text = re.sub(r"\s*@font-face\s*\{[^}]*\}", "", text, count=2)
        found = False
    html_path.write_text(text, encoding="utf-8")
    return found


def have_deps() -> bool:
    try:
        import contextlib
        with contextlib.redirect_stderr(None):
            import weasyprint  # noqa: F401
            import pymupdf  # noqa: F401
        return True
    except Exception:
        return False


def find_python():
    """返回第一个带 weasyprint+pymupdf 的解释器路径，找不到返回 None。"""
    candidates = [
        sys.executable,
        shutil.which("python3"),
        "/opt/homebrew/bin/python3.13",
        "/opt/homebrew/bin/python3.12",
        "/opt/homebrew/bin/python3.11",
        "/usr/bin/python3",
    ]
    seen = set()
    for exe in candidates:
        if not exe or exe in seen:
            continue
        seen.add(exe)
        try:
            r = subprocess.run(
                [exe, "-c", "import weasyprint, pymupdf"],
                capture_output=True, timeout=30,
            )
            if r.returncode == 0:
                return exe
        except Exception:
            continue
    return None


def render(html_path: Path, out_dir: Path):
    import weasyprint

    pdf_path = out_dir / (html_path.stem + ".pdf")
    weasyprint.HTML(str(html_path)).write_pdf(str(pdf_path))
    return pdf_path


def export_pngs(pdf_path: Path, out_dir: Path):
    import pymupdf

    doc = pymupdf.open(str(pdf_path))
    pages = []
    for i, page in enumerate(doc, 1):
        png = out_dir / f"页{i:02d}.png"
        page.get_pixmap(dpi=DPI).save(str(png))
        pages.append(png)
    size = doc[0].rect
    return len(doc), (size.width, size.height), pages


def report_density(pdf_path: Path) -> None:
    """打印每页底部留白（版心内，px）。图文混排时靠它判断分页是否被图挤空。

    判据见 SKILL.md：非末页留白 >220px ≈ 图被整块推到下一页；末页只剩 1-2 行要重排。
    """
    try:
        import pymupdf
    except Exception:
        return
    doc = pymupdf.open(str(pdf_path))
    bottom = doc[0].rect.height - 92 * 0.75   # 下边距 92px
    top = 68 * 0.75                           # 上边距 68px
    gaps = []
    for page in doc:
        ys = [b[3] for b in page.get_text("blocks") if b[4].strip() and b[3] < bottom - 5]
        try:
            ys += [im["bbox"][3] for im in page.get_image_info() if im["bbox"][3] < bottom - 5]
        except Exception:
            pass
        yend = max(ys) if ys else top
        gaps.append(round((bottom - yend) / 0.75))
    doc.close()
    print("留白:  " + "  ".join(f"页{i+1:02d} {g}px" for i, g in enumerate(gaps)))
    body = gaps[:-1]
    if not body:
        return
    worst = max(body)
    last_fill = round((1280 - gaps[-1]) / 1280 * 100)
    print(f"       非末页最松 页{body.index(worst)+1:02d} {worst}px（{round(worst/1280*100)}%）"
          f" · 末页填充 {last_fill}%")
    if worst > 220:
        print("       提示: 有页底部空 >220px —— 多半是图（整块）被推到下一页，回看 figure 宽度/上下间距")
    if gaps[-1] > 1000:
        print("       提示: 末页只剩 1-2 行 —— 小红书里像翻车，按 SKILL.md「末页规则」重排")


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        print("用法: python3 build.py <input.html> [output_dir]")
        return 2

    html_path = Path(args[0]).expanduser().resolve()
    if not html_path.exists():
        print(f"ERROR: 找不到 {html_path}")
        return 2

    if "{{FONT_W04}}" in html_path.read_text(encoding="utf-8"):
        if inject_fonts(html_path):
            print("字体: 仓耳今楷02（已注入本机路径）")
        else:
            print("字体: 未找到仓耳今楷，使用系统宋体回退（版式不受影响）")

    out_dir = Path(args[1]).expanduser().resolve() if len(args) > 1 else html_path.parent
    out_dir.mkdir(parents=True, exist_ok=True)

    # 填充模板槽位检查（宽松：只要还有 {{ }} 就提醒）
    text = html_path.read_text(encoding="utf-8")
    leftovers = [s for s in ("{{文档标题}}", "{{眉标", "{{文档主标题}}", "{{导语段", "{{章节内容}}") if s in text]
    if leftovers:
        print(f"WARN: 模板槽位未填充: {', '.join(leftovers)}")

    if not have_deps():
        exe = find_python()
        if not exe:
            print("ERROR: 找不到同时装有 weasyprint 和 pymupdf 的 Python。")
            print("安装: pip install weasyprint pymupdf")
            return 2
        print(f"当前解释器缺依赖，改用 {exe}")
        return subprocess.call([exe, __file__, str(html_path), str(out_dir)])

    import warnings
    warnings.filterwarnings("ignore")

    print(f"渲染 {html_path.name} ...")
    pdf_path = render(html_path, out_dir)
    n, (w, h), pages = export_pngs(pdf_path, out_dir)

    ok_size = abs(w - EXPECT_PT[0]) < 1 and abs(h - EXPECT_PT[1]) < 1
    print(f"PDF: {pdf_path}")
    print(f"页数: {n}，页面尺寸: {w:.0f}x{h:.0f}pt（期望 810x1080pt = 1080x1440px, 3:4）{'✅' if ok_size else '❌ 尺寸不符，检查 @page size'}")
    print(f"PNG: {len(pages)} 张 @1080×1440 -> {out_dir}")
    report_density(pdf_path)
    if not ok_size:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
