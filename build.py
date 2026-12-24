#!/usr/bin/env python3
"""Build course.ludo.school into docs/ (served by GitHub Pages).

Usage: python3 build.py
Data lives in data/*.json, course bodies in content/<slug>.html,
static files in src/ (copied as-is).
"""
import json, os, re, shutil, html, unicodedata
from datetime import date
from urllib.parse import quote

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "docs")
SITE = "https://course.ludo.school"
DOMAIN = "course.ludo.school"

def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)

courses = load("courses.json")
feedback = load("feedback.json")
certs = load("certificates.json")
programs = load("programs.json") if os.path.exists(os.path.join(ROOT, "data/programs.json")) else {}

def is_ws(c):
    return programs.get(c.get("program"), {}).get("kind") == "workshop"

def cohort_label(c, short=False):
    if is_ws(c):
        return "Workshop"
    return f"K{c['cohort']}" if short else f"Khoá {c['cohort']}"
by_slug = {c["slug"]: c for c in courses}

# ---- sanity checks -------------------------------------------------------
ids, slugs = set(), set()
for c in certs:
    assert c["course"] in by_slug, f"Chứng chỉ {c['id']}: khoá '{c['course']}' không tồn tại"
    assert c["id"] not in ids, f"Trùng mã chứng chỉ {c['id']}"
    assert c["slug"] not in slugs, f"Trùng slug chứng chỉ {c['slug']}"
    assert os.path.exists(os.path.join(ROOT, "src", c["image"])), f"Thiếu ảnh {c['image']}"
    ids.add(c["id"]); slugs.add(c["slug"])
for f in feedback:
    assert f["course"] in by_slug, f"Feedback {f['name']}: khoá '{f['course']}' không tồn tại"
    if f.get("image"): assert os.path.exists(os.path.join(ROOT, "src", f["image"])), f"Thiếu ảnh {f['image']}"

e = lambda s: html.escape(str(s), quote=True)

def vn_date(iso):
    d = date.fromisoformat(iso)
    return f"{d.day:02d}/{d.month:02d}/{d.year}"

def page(title, body, *, desc="", path="/", image="/img/og-default.jpg", robots=None, extra_head=""):
    full_title = f"{title} · Ludo School" if title else "Ludo School · Khoá học"
    return f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(full_title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ludo School">
<meta property="og:title" content="{e(title or 'Ludo School · Khoá học')}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}{image}">
<meta name="twitter:card" content="summary_large_image">
{f'<meta name="robots" content="{robots}">' if robots else ''}
<link rel="icon" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/style.css">
{extra_head}
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="/"><img src="/assets/logo.png" alt="Ludo School" width="1100" height="220"></a>
<nav><a href="/">Khoá học</a><a href="/chung-chi/">Chứng chỉ</a><a href="https://www.ludo.school">Newsletter</a><a href="https://lab.ludo.school">Thư viện</a></nav>
</div></header>
<main class="wrap">
{body}
</main>
<footer class="foot"><div class="wrap">
<p>© Ludo School · <a href="https://www.ludo.school">ludo.school</a> · <a href="https://lab.ludo.school">Ludo Lab, thư viện mở</a> · <a href="mailto:contact@ludo.school">contact@ludo.school</a></p>
</div></footer>
<dialog id="lb" aria-label="Xem ảnh"><div class="bd"></div><div class="sheet"><img alt=""></div><form method="dialog"><button aria-label="Đóng">×</button></form></dialog>
<script src="/assets/site.js" defer></script>
</body>
</html>
"""

def write(rel, content):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(content)

def slugify(t):
    t = t.replace("đ", "d").replace("Đ", "D")
    t = unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")

def group_certs(cs):
    """Certificates grouped by course + class, newest class first."""
    groups = {}
    for c in cs:
        key = c.get("program") or f"{c['course']}-k{c['cohort']}"
        groups.setdefault(key, []).append(c)
    out = []
    for key, items in groups.items():
        items.sort(key=lambda x: x["id"])
        c0 = items[0]
        out.append({"key": key, "course": by_slug[c0["course"]]["name"], "cohort": cohort_label(c0),
                    "date": max(x["completed"] for x in items), "items": items})
    out.sort(key=lambda g: (g["date"], g["key"]), reverse=True)
    return out

def num(n):
    return f'<span class="num" data-n="{n}">{n}</span>'

def cert_row(c):
    course = by_slug[c["course"]]
    return (f'<li data-q="{e((c["name"] + " " + c["id"] + " " + course["name"]).lower())}">'
            f'<a href="/chung-chi/{c["slug"]}/"><span class="n">{e(c["name"])}</span>'
            f'<span class="m"><code>{e(c["id"])}</code></span></a></li>')


def paras(text):
    return "".join("<p>" + "<br>".join(e(l) for l in block.split("\n")) + "</p>" for block in text.split("\n\n"))

def initials(name):
    w = [x for x in name.replace("(", " ").split() if x[:1].isalpha()]
    return (w[0][0] if w else "?").upper()

def render_feedback(fbs):
    cohorts = sorted({f["cohort"] for f in fbs}, reverse=True)
    feat = next((f for f in fbs if f.get("featured")), None)
    feat_html = ""
    if feat:
        feat_html = f"""<figure class="feat"><blockquote>{e(feat['highlight'])}</blockquote>
<figcaption><span class="av">{initials(feat['name'])}</span><span><b>{e(feat['name'])}</b>{e(feat['role'])} · Khoá {feat['cohort']}</span></figcaption></figure>"""
    chips = '<button class="chip on" data-k="all">Tất cả</button>' + "".join(
        f'<button class="chip" data-k="{k}">Khoá {k}</button>' for k in cohorts)
    cards = []
    for f in sorted(fbs, key=lambda x: (-x["cohort"], x["name"].startswith("Học viên ẩn danh"), x["name"])):
        if f is feat:
            continue
        proj = ""
        if f.get("project"):
            label = e(f["project"])
            proj = (f'<a class="proj" href="{e(f["project_url"])}">▶ {label}</a>' if f.get("project_url")
                    else f'<span class="proj">▶ {label}</span>')
        more = ""
        if f["text"].strip() != f["highlight"].strip():
            more = f'<details><summary>Đọc toàn bộ</summary><div class="full">{paras(f["text"])}</div></details>'
        role = f'<span class="r">{e(f["role"])}</span>' if f["role"] else ""
        cards.append(f"""<article class="q" data-k="{f['cohort']}">
<p class="hl">{e(f['highlight'])}</p>
{more}{proj}
<footer><span class="av">{initials(f['name'])}</span><span class="who"><span class="n">{e(f['name'])}</span>{role}</span>
<span class="k">K{f['cohort']}</span></footer>
{f'<button class="src zoom" data-src="/{f["image"]}">Xem bài đăng gốc</button>' if f.get("image") else '<span class="src-note">Từ khảo sát cuối khoá</span>'}
</article>""")
    return f"""<section id="feedback" class="fbsec">
<h2 class="sec">Học viên nói gì</h2>
<p class="fbintro">{len(fbs)} cảm nhận của học viên qua {len(cohorts)} khoá học.</p>
{feat_html}
{'<div class="chips" role="group" aria-label="Lọc theo khoá"><span class="pill" aria-hidden="true"></span>' + chips + '</div>' if len(cohorts) > 1 else ''}
<div class="qs">{''.join(cards)}</div>
</section>"""

# ---- reset output --------------------------------------------------------
if os.path.exists(OUT):
    shutil.rmtree(OUT)
shutil.copytree(os.path.join(ROOT, "src"), OUT)
write("CNAME", DOMAIN + "\n")
write(".nojekyll", "")

# ---- home ----------------------------------------------------------------
cards = []
for c in courses:
    n_fb = sum(1 for f in feedback if f["course"] == c["slug"])
    n_ct = sum(1 for x in certs if x["course"] == c["slug"])
    meta = [f"Giảng viên: {e(c['instructor'])}"]
    if n_fb: meta.append(f"{n_fb} feedback")
    if n_ct: meta.append(f"{n_ct} chứng chỉ")
    cards.append(f"""<a class="card" href="/{c['slug']}/">
<img src="/{c['cover']}" alt="" loading="lazy">
<div class="ct"><h2>{e(c['name'])}</h2><p>{e(c['summary'])}</p><p class="meta">{' · '.join(meta)}</p></div></a>""")

home = f"""<section class="hero">
<h1>Các khoá học của Ludo School</h1>
<p>Cảm thụ &amp; lý luận liên ngành cho người thực hành sáng tạo, khởi đi từ Game. Trang này lưu thông tin các khoá học, cảm nhận của học viên và chứng chỉ hoàn thành.</p>
</section>
<section class="cards">{''.join(cards)}</section>
<section class="cta">
<h2>Tra cứu chứng chỉ</h2>
<p>Mỗi chứng chỉ Ludo School có một đường dẫn riêng để học viên chia sẻ và để nhà tuyển dụng kiểm tra.</p>
<a class="btn" href="/chung-chi/">Tra cứu chứng chỉ</a>
</section>"""
write("index.html", page("", home, desc="Thông tin khoá học, cảm nhận học viên và chứng chỉ của Ludo School."))

# ---- course pages --------------------------------------------------------
for c in courses:
    with open(os.path.join(ROOT, "content", c["slug"] + ".html"), encoding="utf-8") as f:
        content = f.read()
    links = "".join(
        f'<a class="btn{" primary" if l.get("primary") else ""}" href="{e(l["url"])}">{e(l["label"])}</a>'
        for l in c.get("links", []))
    fbs = [f for f in feedback if f["course"] == c["slug"]]
    fb_html = ""
    if fbs:
        fb_html = render_feedback(fbs)
    cs = [x for x in certs if x["course"] == c["slug"]]
    cert_html = ""
    if cs:
        det = "".join(
            f'<details class="grp"><summary><span class="gt">{e(g["cohort"])}</span><span class="gc">{len(g["items"])} chứng chỉ</span></summary>'
            f'<ul class="certs">{"".join(cert_row(x) for x in g["items"])}</ul></details>'
            for g in group_certs(cs))
        cert_html = f'<section id="chung-chi"><h2 class="sec">Chứng chỉ học viên</h2>{det}</section>'
    tabs = []
    def _id(m):
        t = re.sub(r"<[^>]+>", "", m.group(1))
        tabs.append((slugify(t), t))
        return f'<h2 id="{slugify(t)}">{m.group(1)}</h2>'
    content = re.sub(r"<h2>(.*?)</h2>", _id, content)
    if fbs: tabs.append(("feedback", "Cảm nhận học viên"))
    if cs: tabs.append(("chung-chi", "Chứng chỉ"))
    toc = ('<nav class="toc" aria-label="Mục trong trang"><div class="in"><span class="pill" aria-hidden="true"></span>'
           + "".join(f'<a href="#{i}">{e(t)}</a>' for i, t in tabs) + "</div></nav>") if len(tabs) > 2 else ""
    body = f"""<nav class="crumb"><a href="/">Khoá học</a> / {e(c['name'])}</nav>
<article class="course">
<img class="cover" src="/{c['cover']}" alt="{e(c['name'])}">
<h1>{e(c['name'])}</h1>
<p class="sub">{e(c['name_en'])} · Giảng viên: {e(c['instructor'])}</p>
{f'<div class="actions">{links}</div>' if links else ''}
{toc}
<div class="prose">{content}</div>
</article>
{fb_html}
{cert_html}"""
    write(f"{c['slug']}/index.html", page(c["name"], body, desc=c["summary"], path=f"/{c['slug']}/", image="/" + c["cover"]))

# ---- certificate index ---------------------------------------------------
ordered = sorted(certs, key=lambda x: (x["completed"], x["id"]), reverse=True)
idx = f"""<section class="hero">
<h1>Chứng chỉ học viên</h1>
<p>Nhập tên học viên hoặc mã chứng chỉ (ví dụ <code>LS-TA1-01</code>) để kiểm tra.</p>
<div class="sbar">
<svg class="mag" viewBox="-12 -12 24 24" aria-hidden="true"><circle cx="-2" cy="-2" r="7"/><path d="M3.2 3.2 9 9"/></svg>
<input id="q" type="search" placeholder="Tên hoặc mã chứng chỉ" autocomplete="off" aria-label="Tìm chứng chỉ theo tên hoặc mã">
<span class="roll" aria-hidden="true"><span class="pre">Thử tìm</span><span class="w"></span></span>
<span class="fall" aria-hidden="true"></span>
<button type="button" class="clr" aria-label="Xoá nội dung tìm kiếm" tabindex="-1">×</button>

<ul id="sug" role="listbox" aria-label="Gợi ý" hidden></ul>
</div>
</section>
<p class="tally" aria-hidden="true">{num(len(certs))} chứng chỉ</p>
<div id="list">{''.join(
    f'<section class="grp"><h2 class="gh"><span class="gt">{e(g["course"])} · {e(g["cohort"])}</span><span class="gc">{num(len(g["items"]))}</span></h2>'
    f'<ul class="certs">{"".join(cert_row(x) for x in g["items"])}</ul></section>'
    for g in group_certs(certs))}</div>
<div id="empty" hidden><svg class="nomag" viewBox="-36 -36 72 72" aria-hidden="true"><circle cx="-5.7" cy="-5.7" r="21.3"/><path d="M9.9 9.9 28.4 28.4"/><text x="-5.7" y="3.3" text-anchor="middle">?</text></svg>
<div class="txt"><strong>Không tìm thấy “<span class="qq"></span>”</strong><span>Thử viết không dấu, chỉ gõ tên, hoặc kiểm tra lại mã. Nếu vẫn không thấy, hãy liên hệ <a href="mailto:contact@ludo.school">contact@ludo.school</a>.</span></div></div>
<p class="sr" role="status" id="qstatus"></p>"""
write("chung-chi/index.html", page("Chứng chỉ học viên", idx, desc="Tra cứu và xác thực chứng chỉ hoàn thành khoá học của Ludo School.", path="/chung-chi/"))

# ---- certificate pages ---------------------------------------------------
for c in certs:
    course = by_slug[c["course"]]
    d = date.fromisoformat(c["completed"])
    url = f"{SITE}/chung-chi/{c['slug']}/"
    ws = is_ws(c)
    cert_name = f"{course['name']} ({cohort_label(c)})"
    pdf = (f'<a class="btn dl" href="/{c["pdf"]}" download="Ludo-School-{c["id"]}.pdf"><span class="lbl">Tải PDF</span><svg class="st" viewBox="-12 -12 24 24" aria-hidden="true"><circle class="sp" r="8"/><path class="ck" d="M-6 0.5-1.8 4.6 6.4-4.4"/></svg><span class="sr" role="status"></span></a>'
           if c.get("pdf") else "")
    date_dt = "Ngày tham dự" if ws else "Ngày hoàn thành"
    li = ("https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME"
          f"&name={quote(cert_name)}&organizationName={quote('Ludo School')}"
          f"&issueYear={d.year}&issueMonth={d.month}&certUrl={quote(url, safe='')}&certId={quote(c['id'])}")
    body = f"""<nav class="crumb"><a href="/chung-chi/">Chứng chỉ</a> / {e(c['name'])}</nav>
<article class="cert">
<button class="zoom certimg" data-src="/{c['image']}" aria-label="Phóng to chứng chỉ"><img src="/{c['image']}" alt="Chứng chỉ của {e(c['name'])}"></button>
<div class="verified"><svg class="tick" viewBox="-60 -60 120 120" aria-hidden="true"></svg><span>Chứng chỉ hợp lệ, do Ludo School cấp</span></div>
<h1>{e(c['name'])}</h1>
<dl>
<dt>{'Chương trình' if ws else 'Khoá học'}</dt><dd><a href="/{course['slug']}/">{e(course['name'])}</a> · {e(programs[c['program']].get('label', cohort_label(c)) if ws else cohort_label(c))}</dd>
<dt>{'Diễn giả' if ws else 'Giảng viên'}</dt><dd>{e(programs[c['program']]['signers'][0]['name'] if ws else course['instructor'])}</dd>
<dt>{date_dt}</dt><dd>{vn_date(c['completed'])}</dd>
<dt>Mã chứng chỉ</dt><dd><code class="cid" aria-label="{e(c['id'])}">{e(c['id'])}</code></dd>
<dt>Đường dẫn</dt><dd><code class="url">{e(url)}</code></dd>
</dl>
<div class="actions">
<a class="btn primary" href="{e(li)}" target="_blank" rel="noopener">Thêm vào LinkedIn</a>
<a class="btn" href="/{c['image']}" download="Ludo-School-{c['id']}.jpg">Tải ảnh</a>
{pdf}
<button class="btn copy" data-copy="{e(url)}"><span class="ic" aria-hidden="true"><svg class="cp" viewBox="-20 -20 40 40"><rect x="-13" y="-15" width="18" height="20" rx="3"/><rect x="-5" y="-6" width="18" height="20" rx="3"/></svg><svg class="ok" viewBox="-20 -20 40 40"><path d="M-12 0.5-3.6 8.9 12.8-8.7"/></svg></span><span class="lbl">Sao chép đường dẫn</span><span class="tip" aria-hidden="true">Đã sao chép</span><span class="sr" role="status"></span></button>
</div>
</article>"""
    write(f"chung-chi/{c['slug']}/index.html",
          page(f"Chứng chỉ {course['name']} · {c['name']}", body,
               desc=(f"{c['name']} đã tham dự workshop {course['name']} của Ludo School ngày {vn_date(c['completed'])}." if ws else
                     f"{c['name']} đã hoàn thành khoá {course['name']} ({cohort_label(c)}) của Ludo School ngày {vn_date(c['completed'])}."),
               path=f"/chung-chi/{c['slug']}/", image="/" + c["image"], robots="noindex"))

# ---- redirects (certificate reissued under another slug) ------------------
for old, new in load("redirects.json").items():
    assert old not in slugs and new in slugs, f"Chuyển hướng sai: {old} → {new}"
    to = f"{SITE}/chung-chi/{new}/"
    write(f"chung-chi/{old}/index.html", f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={to}"><link rel="canonical" href="{to}"><title>Chứng chỉ đã chuyển · Ludo School</title></head><body><a href="{to}">Chứng chỉ đã chuyển sang đường dẫn mới</a></body></html>')

# ---- 404 -----------------------------------------------------------------
write("404.html", page("Không tìm thấy trang", """<div class="nf" aria-hidden="true">
<span class="bar" style="top:20px;width:194px"></span><span class="bar" style="top:50px;width:301px"></span><span class="bar" style="top:80px;width:258px"></span><span class="bar" style="top:110px;width:322px"></span><span class="bar" style="top:141px;width:172px"></span>
<span class="four l">4</span><span class="four r">4</span>
<svg class="lens" viewBox="-40 -40 80 80"><path class="h" d="M17 17 33.7 33.7"/><circle class="g" r="23.6"/><circle class="o" r="23.6"/></svg>
</div>
<section class="hero"><h1>Không tìm thấy trang</h1>
<p>Đường dẫn này không tồn tại. Bạn có thể quay về <a href="/">danh sách khoá học</a> hoặc <a href="/chung-chi/">tra cứu chứng chỉ</a>.</p></section>""", robots="noindex"))

# ---- sitemap (courses only; certificate pages are noindex) ---------------
urls = ["/", "/chung-chi/"] + [f"/{c['slug']}/" for c in courses]
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      + "".join(f"<url><loc>{SITE}{u}</loc></url>\n" for u in urls) + "</urlset>\n")
write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")

print(f"Đã build {len(courses)} khoá, {len(feedback)} feedback, {len(certs)} chứng chỉ → docs/")
