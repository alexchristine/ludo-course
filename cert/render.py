#!/usr/bin/env python3
"""Render certificate images (JPG for the site) and print-ready PDFs.

    python3 cert/render.py              # render every certificate that has a program
    python3 cert/render.py LS-DT1-01 …  # render only these IDs

Needs: pip install playwright segno pillow && python3 -m playwright install chromium
Output: src/img/certs/<slug>.jpg (2000 px wide) and src/pdf/<slug>.pdf (A4 landscape).
"""
import html, io, json, os, sys
from datetime import date
import segno
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CERT = os.path.join(ROOT, "cert")
SITE = "https://course.ludo.school"
e = lambda s: html.escape(str(s))


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)


def qr_svg(url):
    buf = io.BytesIO()
    segno.make(url, error="m").save(buf, kind="svg", border=0, dark="#1a1a1a", xmldecl=False, svgns=True, nl=False)
    svg = buf.getvalue().decode()
    import re
    w = re.search(r'width="([\d.]+)"', svg).group(1)
    h = re.search(r'height="([\d.]+)"', svg).group(1)
    svg = re.sub(r'\s(width|height)="[^"]*"', "", svg, count=2)
    return svg.replace("<svg ", f'<svg viewBox="0 0 {w} {h}" shape-rendering="crispEdges" ', 1)


def signer_html(s):
    sig = s.get("signature")
    if sig:
        src = "file://" + os.path.join(ROOT, sig)
        return (f'<div class="signer"><div class="sig"><img src="{e(src)}" alt=""></div>'
                f'<div class="nm">{e(s["name"])}</div><div class="rl">{e(s["role"])}</div></div>')
    return f'<div class="signer nosig"><div class="nm">{e(s["name"])}</div><div class="rl">{e(s["role"])}</div></div>'



def guilloche(w=1043, h=714, amp=3.2, band=8, step=9.0):
    """Two interleaved sine waves running round the frame, like security print."""
    import math
    out = []
    for phase in (0, math.pi):
        for edge in ("t", "b", "l", "r"):
            n = w if edge in "tb" else h
            pts = []
            x = 0.0
            while x <= n:
                o = band / 2 + amp * math.sin(2 * math.pi * x / step + phase)
                if edge == "t": pts.append((x, o))
                elif edge == "b": pts.append((x, h - o))
                elif edge == "l": pts.append((o, x))
                else: pts.append((w - o, x))
                x += 1.5
            out.append("M" + " L".join(f"{a:.1f},{b:.1f}" for a, b in pts))
    return (f'<path d="{" ".join(out)}" fill="none" stroke="#c84e00" stroke-width=".45" opacity=".55"/>')


def page_html(cert, program, course, template):
    d = date.fromisoformat(cert["completed"])
    url = f"{SITE}/chung-chi/{cert['slug']}/"
    workshop = program.get("kind") == "workshop"
    values = {
        "ID": e(cert["id"]),
        "EYEBROW": "Chứng nhận tham dự" if workshop else "Chứng chỉ hoàn thành",
        "NAME": e(cert["name"]),
        "DID": "đã tham dự chuỗi workshop" if workshop else "đã hoàn thành khoá học",
        "COURSE": e(course["name"]),
        "COHORT": e(program.get("label") or f"Khoá {program['cohort']}"),
        "BLURB": e(program["blurb"]),
        "SIGNERS": "".join(signer_html(s) for s in program["signers"]),
        "YEAR": str(d.year),
        "DATELABEL": "Ngày tham dự" if workshop else "Ngày hoàn thành",
        "DATE": f"{d.day:02d}/{d.month:02d}/{d.year}",
        "URL": e(url.replace("https://", "")).replace("/", "/<wbr>"),
        "QR": qr_svg(url),
        "GUIL": GUIL,
    }
    out = template
    for k, v in values.items():
        out = out.replace("{{" + k + "}}", v)
    return out


GUIL = guilloche()


def main(ids=None):
    certs = load("certificates.json")
    programs = load("programs.json")
    courses = {c["slug"]: c for c in load("courses.json")}
    todo = [c for c in certs if c.get("program") in programs and (not ids or c["id"] in ids)]
    if not todo:
        print("Không có chứng chỉ nào cần render.")
        return
    with open(os.path.join(CERT, "template.html"), encoding="utf-8") as f:
        template = f.read()
    os.makedirs(os.path.join(ROOT, "src/img/certs"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "src/pdf"), exist_ok=True)
    tmp = os.path.join(CERT, "_render.html")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1123, "height": 794}, device_scale_factor=2)
        for i, cert in enumerate(todo, 1):
            program = programs[cert["program"]]
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(page_html(cert, program, courses[program["course"]], template))
            page.goto("file://" + tmp)
            page.evaluate("document.fonts.ready")
            png = page.screenshot(type="png", full_page=False)
            im = Image.open(io.BytesIO(png)).convert("RGB")
            im = im.resize((2000, round(im.height * 2000 / im.width)), Image.LANCZOS)
            im.save(os.path.join(ROOT, "src", cert["image"]), "JPEG", quality=88, progressive=True)
            page.pdf(path=os.path.join(ROOT, "src", cert["pdf"]), width="297mm", height="210mm", print_background=True)
            print(f"[{i}/{len(todo)}] {cert['id']} {cert['name']}")
        browser.close()
    os.remove(tmp)


if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
