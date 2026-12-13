#!/usr/bin/env python3
"""Thêm một chứng chỉ mới.

  python3 scripts/add_cert.py <course-slug> <khoá> "<Họ tên>" <YYYY-MM-DD> <ảnh-chứng-chỉ> [link-liên-hệ]

Ví dụ:
  python3 scripts/add_cert.py cam-tinh-thanh-am 2 "Nguyễn Văn A" 2027-03-01 ~/Downloads/a.png

Script tự cấp mã (LS-TA2-01, LS-TA2-02…), tạo slug URL, nén ảnh vào src/img/certs/,
ghi vào data/certificates.json rồi build lại docs/. Sau đó chỉ cần commit & push.
"""
import json, os, re, subprocess, sys, unicodedata
from datetime import date
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def slugify(s):
    s = s.replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def main():
    if len(sys.argv) < 6:
        sys.exit(__doc__)
    course_slug, cohort, name, completed, img = sys.argv[1:6]
    contact = sys.argv[6] if len(sys.argv) > 6 else ""
    cohort = int(cohort)
    date.fromisoformat(completed)

    courses = {c["slug"]: c for c in json.load(open(os.path.join(ROOT, "data/courses.json"), encoding="utf-8"))}
    if course_slug not in courses:
        sys.exit(f"Không có khoá '{course_slug}'. Các khoá: {', '.join(courses)}")
    code = courses[course_slug]["code"]

    path = os.path.join(ROOT, "data/certificates.json")
    certs = json.load(open(path, encoding="utf-8"))
    prefix = f"LS-{code}{cohort}-"
    n = 1 + max([int(c["id"].rsplit("-", 1)[1]) for c in certs if c["id"].startswith(prefix)] or [0])
    cid = f"{prefix}{n:02d}"
    short = "-".join(course_slug.removeprefix("cam-tinh-").split("-")[:2])
    slug = f"{short}-k{cohort}-{slugify(name)}"
    while any(c["slug"] == slug for c in certs):
        slug += "-2"

    out_rel = f"img/certs/{slug}.jpg"
    im = Image.open(os.path.expanduser(img)).convert("RGB")
    if im.width > 2000:
        im = im.resize((2000, round(im.height * 2000 / im.width)), Image.LANCZOS)
    im.save(os.path.join(ROOT, "src", out_rel), "JPEG", quality=90, progressive=True)

    certs.append({"id": cid, "slug": slug, "course": course_slug, "cohort": cohort, "name": name,
                  "completed": completed, "image": out_rel, "contact": contact, "notion": ""})
    with open(path, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in certs) + "\n]\n")

    subprocess.run([sys.executable, os.path.join(ROOT, "build.py")], check=True)
    print(f"{cid}  https://course.ludo.school/chung-chi/{slug}/")

if __name__ == "__main__":
    main()
