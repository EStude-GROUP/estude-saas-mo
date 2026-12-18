# EStude Mobile

Ứng dụng dành riêng cho **học sinh**, xây dựng bằng Expo SDK 57, React Native, TypeScript và NativeWind. Đăng nhập bằng tài khoản do nhà trường cấp qua portal học sinh; app không hỗ trợ tự đăng ký hoặc đăng nhập vai trò khác.

## Chạy ứng dụng

Khuyến nghị Node.js 24.3 trở lên trong nhánh 24 LTS. Các phiên bản Node tương thích khác được khai báo trong `package.json`.

```bash
npm install
npm start
npm start -- --android
```

Quét QR bằng Expo Go, hoặc chạy `npm run android` / `npm run ios` với môi trường native đã được thiết lập. Xem giao diện bằng trình duyệt qua `npm run web`.

## Chạy web local với API production

```bash
npm run web:prod
```

Mở `http://localhost:8094`. Lệnh này bật proxy chỉ trên máy local tại
`127.0.0.1:8096`, cho danh sách trường, API học sinh và WebSocket chat.
Chỉ API `saas-api.estude.io.vn` và cổng `student-*.estude.io.vn` được chuyển tiếp;
token xác thực vẫn được backend kiểm tra. Proxy không chuyển cookie localhost
lên production và không lưu cookie production trên máy. Dừng bằng Ctrl+C.

Lệnh mới tự đặt env production và cờ `EXPO_PUBLIC_WEB_PROD_PROXY=1` cho phiên
Expo này. Không thêm cờ đó vào env dùng chung. `npm run web` và native vẫn dùng
cấu hình thông thường; bản build production không dùng proxy. Dữ liệu từ server
là dữ liệu thật: làm bài, nộp bài, gửi tin nhắn sẽ cập nhật production.

Hai cổng `8094` và `8096` cần trống trước khi chạy. Nếu đã có Expo dùng cổng 8094,
dừng tiến trình cũ bằng Ctrl+C trước.

## Chọn trường và đăng nhập theo tenant

Chọn trường và đăng nhập nằm chung một màn. Mở ô **Trường học**, tìm theo tên
hoặc mã trường rồi chọn; app xác minh trường và hiện ngay ô tài khoản, mật khẩu
bên dưới. Danh sách lấy từ `GET /api/v1/public/schools`;
app xác minh `GET /api/v1/tenant` khớp ID, mã trường và portal `student` trước
khi lưu trường và gửi thông tin đăng nhập. Chỉ dùng hostname mới
`student-<mã-trường>.<tên-miền-gốc>`; các địa chỉ cũ phải được cập nhật trong
hồ sơ trường ở SaaS Admin, không đổi tên miền bằng cách đoán từ client.

Muốn đổi trường thì chọn trường khác ngay trong ô **Trường học**. Trường được nhớ
trên thiết bị; đổi trường xóa thông tin phiên cũ trước khi đổi đích API. Phiên
cũ chưa gắn trường không được khôi phục. Dữ liệu học tập và bản nháp bài thi
lưu trên máy cũng được tách theo cổng trường.

App dùng `/auth/student/mobile/login` và `/auth/student/mobile/refresh-token`,
lưu access/refresh token trong SecureStore trên native và sessionStorage của
tab trên web. Refresh token xoay vòng; app không phụ thuộc cookie bên thứ ba.
Backend vẫn xác thực tenant từ hostname đã đăng ký và kiểm tra tài khoản học sinh.

## Chạy với SaaS backend local

1. Khởi động PostgreSQL, Redis và API Go trong `../estude-saas-backend`.
2. Chạy `npm run dev:saas` trong `../estude-saas-frontend` để có proxy cổng trường
   tại cổng `8091`.
3. Chạy `npm run web -- --port 8094` trong project này và mở
   `http://localhost:8094`.

Danh sách mặc định lấy từ `http://localhost:8090/api/v1/public/schools`.
Các trường local phải đăng ký hostname mới, ví dụ
`student-demo-school.localhost`. Khi phát triển, app dùng HTTP/cổng `8091` cho
hostname `.localhost`; production giữ nguyên HTTPS của cổng trường đã đăng ký.

Backend phải cấu hình `MOBILE_WEB_ORIGINS=http://localhost:8094` khi xem app qua
trình duyệt. Biến này chỉ cho phép origin tin cậy dùng cổng học sinh qua mobile
auth/bearer token; các cổng vai trò khác và luồng cookie của web trường vẫn
kiểm tra Origin riêng. Production chỉ cho phép origin HTTPS chính xác.

Có thể đặt `EXPO_PUBLIC_SCHOOL_DIRECTORY_URL` và
`EXPO_PUBLIC_SCHOOL_BASE_DOMAIN` theo `.env.example`, sau đó khởi động lại Expo.
Các biến public không chứa secret. Xem trên điện thoại thật cần DNS và địa chỉ
cổng trường truy cập được từ thiết bị; `.localhost` chỉ dùng trên máy chạy web.

## Chức năng học sinh

- Trang chủ, môn/lớp học, học liệu giáo viên, xem và tải tài liệu.
- Sổ điểm chính thức, lọc năm học/lớp/học kỳ, đánh giá bằng điểm hoặc Đạt/Chưa đạt.
- Bài thi: mã truy cập, tiếp tục lượt đang làm, tự lưu đáp án, bản nháp cục bộ, đồng hồ, nộp tự động khi hết giờ, kết quả và nhận xét giáo viên.
- Phân tích kết quả, lý thuyết cần củng cố, nguồn tham chiếu, phản hồi AI, luyện tập dễ/khó và lịch sử luyện tập.
- Lộ trình học, nhiệm vụ, xác nhận đọc học liệu, báo khó khăn, phản hồi hỗ trợ và theo dõi tiến bộ.
- AI Study Coach: tải PDF, xử lý/hủy/xử lý lại, bản đồ kiến thức, flashcards theo lịch, quiz bốn dạng câu hỏi, xuất đề PDF, mastery và insights.
- Chat lớp thời gian thực, tải lịch sử và tệp đính kèm; thông báo, điểm danh và mở đúng nội dung liên quan.
- Đăng nhập bằng tài khoản nhà trường cấp, cập nhật liên hệ/avatar, đổi mật khẩu, quản lý và thu hồi phiên đăng nhập.

App dùng lại API hiện có và kiểm tra quyền truy cập của tài khoản. Backend vẫn là nơi quyết định quyền và dữ liệu được phép xem.

## Kiểm tra

```bash
npm run typecheck
npm run test:student
npm run export:check
```

`export:check` đóng gói JavaScript/assets cho Android, iOS và web; không tạo APK/IPA và không thay thế kiểm thử trên thiết bị.

Khi chọn trường, app tải branding từ `/api/v1/tenant` và áp dụng tên hiển thị,
màu giao diện và ảnh logo cho bước chọn trường lẫn màn đăng nhập. Ảnh dùng
đúng URL `/api/v1/tenant/logo?v=<revision>` của trường. Nếu chưa cấu hình ảnh
hoặc ảnh không tải được, app giữ tên trường và không thay logo bằng chữ viết tắt.
Cập nhật ảnh trong phần giao diện trường ở SaaS Admin rồi chọn lại trường để tải
cấu hình mới.
