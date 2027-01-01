# English 365

Lộ trình tự học tiếng Anh 365 ngày, chạy bằng một trang web tĩnh (`index.html`, dữ liệu bài học trong `data.js`, `data2.js`; 528 câu giao tiếp theo 48 tình huống trong `data3.js`).

## Đồng bộ tiến độ qua Supabase
Bản trên GitHub Pages cho học viên đăng nhập bằng email (nút góc dưới phải) để lưu tiến độ lên Supabase và học tiếp trên máy khác. Không đăng nhập thì tiến độ chỉ nằm trên máy, như trước.
- Mỗi người một bản ghi riêng trong bảng `app_state` (app `e365`, scope = id tài khoản); người khác không đọc được.
- Khi mở trên máy mới, tiến độ trên máy và trên máy chủ được gộp: ngày nào đánh dấu sau thì lấy bản đó.
- File liên quan: `config.js`, `sb-sync.js`, `vendor/supabase-2.45.4.js`.
