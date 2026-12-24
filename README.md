# Ludo School · Khoá học

Site tĩnh tại **https://course.ludo.school**: thông tin khoá học, feedback học viên và URL chứng chỉ. Thay cho trang Notion cũ `ludoschool.notion.site`. Chạy trên GitHub Pages (nhánh `main`, thư mục `/docs`), miễn phí.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `data/courses.json` | Danh sách khoá học (tên, giảng viên, mô tả ngắn, ảnh bìa, nút đăng ký) |
| `content/<slug>.html` | Nội dung chi tiết từng khoá (HTML đơn giản) |
| `data/feedback.json` | Feedback học viên (ảnh chụp + tên, công tác, khoá) |
| `data/certificates.json` | Chứng chỉ (mã, slug URL, học viên, ngày hoàn thành, ảnh) |
| `src/` | Font, logo, CSS, JS và toàn bộ ảnh |
| `build.py` | Sinh site vào `docs/` |
| `docs/` | Bản đã build — GitHub Pages phục vụ thư mục này. Không sửa tay. |

## URL

- Khoá học: `/<slug>/` (vd. `/cam-tinh-thanh-am/`)
- Danh sách & tra cứu chứng chỉ: `/chung-chi/` (hỗ trợ `?q=tên-hoặc-mã`)
- Chứng chỉ: `/chung-chi/<slug>/` (vd. `/chung-chi/thanh-am-k1-nguyen-trung-kien/`)

Mã chứng chỉ có dạng `LS-<mã khoá><số khoá>-<số thứ tự>`, vd. `LS-TA1-01`. Mã khoá: DT (Điện tử), TK (Truyện kể), TA (Thanh âm), TH (Triết học), PX (Pixelmancy).

**Đã cấp thì không đổi slug/mã** — học viên đã dán link lên LinkedIn/CV.

Trang chứng chỉ có `noindex` để tên học viên không bị Google index; link vẫn mở và chia sẻ bình thường. Link liên hệ (Facebook) của học viên chỉ lưu trong dữ liệu, không hiển thị.

## Cập nhật

```bash
# Thêm chứng chỉ (tự cấp mã, nén ảnh, build lại)
python3 scripts/add_cert.py cam-tinh-thanh-am 2 "Nguyễn Văn A" 2027-03-01 ~/Downloads/chung-chi.png

# Sửa khoá học / feedback: sửa file trong data/ hoặc content/, rồi
python3 build.py
```

Sau đó commit và push lên `main`; GitHub Pages cập nhật sau khoảng 1 phút.

Thêm khoá mới: thêm một mục vào `data/courses.json` (có `code` 2 chữ cái), tạo `content/<slug>.html`, đặt ảnh bìa vào `src/img/courses/`.

Cần: Python 3 + Pillow (`pip install pillow`) — chỉ dùng cho `add_cert.py`.

## Cấp chứng chỉ cho lớp mới

1. Thêm lớp vào `data/programs.json` (khoá = `<khoá-học>-k<N>`, vd. `dien-tu-k5`):
   `course`, `cohort`, `code` (vd. `DT5`), `date` (ngày buổi cuối, YYYY-MM-DD), `blurb`, `signers`.
   Workshop thì thêm `"kind": "workshop"` và `"label"`.
2. Xuất danh sách học viên ra `.csv` (cần cột `Họ tên`) hoặc `.txt` mỗi dòng một tên.
   **Không** để file này trong repo (repo công khai).
3. `python3 scripts/issue.py dien-tu-k5 ~/Downloads/k5.csv`
   → chuẩn hoá tên, cấp mã `LS-DT5-NN`, vẽ ảnh JPG + PDF, build lại site, in bảng tên/mã/link.
   Tên thiếu (một chữ, email, biệt danh) bị bỏ qua và được liệt kê để sửa.
   Chứng chỉ cấp lại dưới slug khác: thêm `"slug cũ": "slug mới"` vào `data/redirects.json` để link cũ tự chuyển.
4. Sửa tên sau khi cấp: `python3 scripts/fix_name.py LS-DT5-03 "Tên đúng"` (URL đổi theo tên).
5. Commit + push; Pages cập nhật sau 1–2 phút.

Mẫu chứng chỉ: `cert/template.html` (A4 ngang). Chữ ký: PNG nền trong suốt trong `cert/signatures/`,
khai báo ở `signers[].signature`. Vẽ lại toàn bộ sau khi đổi mẫu: `python3 cert/render.py`.
Chứng chỉ Triết học K1 (LS-TH1-01) vẫn dùng ảnh gốc, không có `program` nên không bị vẽ lại.

## Chuyển động

`src/assets/site.js` chuyển 9 component từ repo riêng `ui-motion-kit` (React + Motion) sang JS thuần, giữ nguyên thông số lò xo và thời lượng: PressDown (nút), CopyFeedback (sao chép link chứng chỉ), HandDrawnTick (nhãn "Chứng chỉ hợp lệ"), FilterChips (lọc feedback theo khoá), SoftFocusDialog (phóng to ảnh), PlaceholderRoll, ClearField, NoResults (tra cứu chứng chỉ), NotFound (trang 404).
Thêm 22/12/2026: DecodeLock (mã trên trang chứng chỉ), OdometerRoll (số đếm khi tra cứu), LiveSuggestions (gợi ý tên khi gõ), SlidingPill (thanh mục dính trên trang khoá học), DragToClose (ảnh chứng chỉ dạng sheet trên điện thoại), LoadSuccess (nút Tải PDF). PressDown dùng ζ 0.7 thay vì 0.42 cho bớt nảy.
Mọi hiệu ứng nhảy thẳng tới trạng thái cuối khi máy bật giảm chuyển động.

## Quy ước giao diện

Chữ thường có hoa đầu câu (không in hoa giãn chữ), tiêu đề Montserrat 600, màu cam chỉ dùng cho link, nút chính và điểm nhấn; mã và số dùng chữ mono, đều cột. Không dùng vân giấy, viền trang trí hay bóng màu.
