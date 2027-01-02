# English 365

Lộ trình tự học tiếng Anh 365 ngày, chạy bằng một trang web tĩnh (`index.html`, dữ liệu bài học trong `data.js`, `data2.js`; 528 câu giao tiếp theo 48 tình huống trong `data3.js`; 576 từ và 480 câu đời sống trong `data4.js`; 720 mẫu câu thêm trong `data5.js`; 96 bài Kids lớp 1 đến 12 trong `kids.js`; 72 bài ngữ pháp Kids trong `kidsg.js`; 48 bài ngữ pháp IELTS 6 mức trong `ielts.js`; câu hỏi ngữ pháp của bài test trong `tests.js`; phiên âm IPA giọng Mỹ trong `ipa.js`, dựa trên CMU Pronouncing Dictionary, giấy phép ở `LICENSE-cmudict.txt`; tranh bối cảnh trong `art.js`).

## Đăng nhập và đồng bộ qua Supabase
Bản trên GitHub Pages bắt buộc đăng nhập bằng mật khẩu hoặc link email. Chỉ email có trong danh sách và đang dùng mới vào được.
- Tài khoản và mật khẩu do quản trị tạo trên Supabase (Authentication, Users, Add user, chọn Auto Confirm User), rồi thêm email vào app.
- Quản trị thêm, khoá, xoá người dùng và đặt quyền cho vai trò ngay trong app: bấm tên trạng thái ở góc trên bên phải, chọn Người dùng và vai trò. Quyền "Thấy phần Kids" của vai trò quyết định ai thấy mục Kids.
- Danh sách nằm ở `app_members`, vai trò ở `app_roles` (app `e365`). Migration để ở repo pmo-2027-minisite.
- Mỗi người một bản tiến độ riêng trong `app_state` (app `e365`, scope = id tài khoản); người khác, kể cả quản trị, không đọc được.
- Khi mở trên máy mới, tiến độ trên máy và trên máy chủ được gộp: ngày nào đánh dấu sau thì lấy bản đó. Người khác đăng nhập trên cùng máy thì bắt đầu từ bản của người đó.
- File liên quan: `config.js`, `access.js` (chép từ PMO và Roster), `sb-sync.js`, `vendor/supabase-2.45.4.js`.

## Thêm từ hoặc câu
Mỗi từ tiếng Anh mới phải có phiên âm trong `ipa.js` (`window.IPA`). Từ đọc khác đi theo ngữ cảnh thì thêm vào `window.IPAX`. Không đổi chữ của câu và từ đã có vì thẻ ôn nhớ theo chính chữ đó.

## Bài test, Kids và ghi âm
- Đề test được trộn mới mỗi lần từ từ, mẫu câu, câu của tuần, tháng, quý và câu ngữ pháp trong `tests.js`. Đạt từ 80 điểm.
- Kết quả nằm trong tiến độ của mỗi người: `tests` (điểm), `hard` (sổ từ khó), `kids` (sao từng bài), `from` (ngày bắt đầu sau khi kiểm tra đầu vào).
- Bản ghi âm chỉ ở trong bộ nhớ của trang, không gửi lên máy chủ và mất khi sang câu khác.
