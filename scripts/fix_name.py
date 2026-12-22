#!/usr/bin/env python3
"""Sửa tên trên một chứng chỉ đã cấp (giữ nguyên mã).

    python3 scripts/fix_name.py LS-TK2-15 "Bùi Trang"

Đổi tên, đổi URL theo tên mới, vẽ lại ảnh + PDF và build lại site.
Lưu ý: URL cũ sẽ không còn; nếu học viên đã nhận link cũ, gửi lại link mới.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from issue import clean_name, slugify  # noqa: E402

cid, new = sys.argv[1], clean_name(sys.argv[2])
path = os.path.join(ROOT, "data/certificates.json")
certs = json.load(open(path, encoding="utf-8"))
c = next(x for x in certs if x["id"] == cid)
if not c.get("program"):
    sys.exit("Chứng chỉ này làm theo mẫu cũ, không vẽ lại được bằng script.")
for k in ("image", "pdf"):
    old = os.path.join(ROOT, "src", c[k])
    if os.path.exists(old):
        os.remove(old)
c["name"] = new
c["slug"] = f"{c['program']}-{slugify(new)}"
c["image"] = f"img/certs/{c['slug']}.jpg"
c["pdf"] = f"pdf/{c['slug']}.pdf"
with open(path, "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in certs) + "\n]\n")
subprocess.run([sys.executable, os.path.join(ROOT, "cert/render.py"), cid], check=True)
subprocess.run([sys.executable, os.path.join(ROOT, "build.py")], check=True)
print(f"{new}\t{cid}\thttps://course.ludo.school/chung-chi/{c['slug']}/")
