#!/usr/bin/env python3
"""Cấp chứng chỉ cho cả lớp.

    python3 scripts/issue.py <program> <danh-sách>

<program>    khoá trong data/programs.json, vd. dien-tu-k5 (thêm program mới trước).
<danh-sách>  file .csv có cột "Họ tên" (xuất từ Google Sheet) hoặc .txt mỗi dòng một tên.

Script: chuẩn hoá tên, bỏ tên trùng, cấp mã LS-<code>-NN và URL /chung-chi/<slug>/,
vẽ ảnh + PDF (cert/render.py), ghi data/certificates.json, build lại docs/,
và in ra bảng tên → mã → link để dán vào sheet / gửi học viên.
Chạy lại với cùng danh sách thì không cấp trùng.
"""
import csv, json, os, re, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://course.ludo.school"


def clean_name(n):
    n = unicodedata.normalize("NFC", n)
    n = re.sub(r"\s*\(.*?\)\s*", " ", n)
    n = re.sub(r"\s+", " ", n).strip()
    if n.isupper() or n.islower() or any(w[:1].islower() for w in n.split()):
        n = " ".join(w[:1].upper() + w[1:].lower() for w in n.split())
    return n


def slugify(s):
    s = s.replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def read_names(path):
    if path.endswith(".txt"):
        return [l.strip() for l in open(path, encoding="utf-8") if l.strip()]
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    key = next(k for k in rows[0] if k and k.strip().lower() in ("họ tên", "ho ten", "name", "tên"))
    return [r[key] for r in rows if r.get(key, "").strip()]


def main(program_id, roster):
    programs = json.load(open(os.path.join(ROOT, "data/programs.json"), encoding="utf-8"))
    if program_id not in programs:
        sys.exit(f"Chưa có program '{program_id}' trong data/programs.json")
    prog = programs[program_id]
    path = os.path.join(ROOT, "data/certificates.json")
    certs = json.load(open(path, encoding="utf-8"))
    prefix = f"LS-{prog['code']}-"
    taken = {c["name"] for c in certs if c.get("program") == program_id}
    n = max([int(c["id"].rsplit("-", 1)[1]) for c in certs if c["id"].startswith(prefix)] or [0])
    slugs = {c["slug"] for c in certs}
    new, problems = [], []
    for raw in read_names(roster):
        name = clean_name(raw)
        if "@" in name or len(name.split()) < 2:
            problems.append(raw)
            continue
        if name in taken:
            continue
        taken.add(name)
        n += 1
        slug = f"{program_id}-{slugify(name)}"
        while slug in slugs:
            slug += "-2"
        slugs.add(slug)
        new.append({"id": f"{prefix}{n:02d}", "slug": slug, "program": program_id, "course": prog["course"],
                    "cohort": prog["cohort"], "name": name, "completed": prog["date"],
                    "image": f"img/certs/{slug}.jpg", "pdf": f"pdf/{slug}.pdf"})
    if problems:
        print("Bỏ qua (tên chưa đầy đủ, cần sửa trong danh sách):", *problems, sep="\n  ")
    if not new:
        print("Không có chứng chỉ mới.")
        return
    certs += new
    with open(path, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in certs) + "\n]\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "cert/render.py"), *[c["id"] for c in new]], check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, "build.py")], check=True)
    print("\nHọ tên\tMã\tLink")
    for c in new:
        print(f"{c['name']}\t{c['id']}\t{SITE}/chung-chi/{c['slug']}/")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
