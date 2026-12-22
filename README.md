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

## Chuyển động

`src/assets/site.js` chuyển 9 component từ repo riêng `ui-motion-kit` (React + Motion) sang JS thuần, giữ nguyên thông số lò xo và thời lượng: PressDown (nút), CopyFeedback (sao chép link chứng chỉ), HandDrawnTick (nhãn "Chứng chỉ hợp lệ"), FilterChips (lọc feedback theo khoá), SoftFocusDialog (phóng to ảnh), PlaceholderRoll, ClearField, NoResults (tra cứu chứng chỉ), NotFound (trang 404). Mọi hiệu ứng nhảy thẳng tới trạng thái cuối khi máy bật giảm chuyển động.
