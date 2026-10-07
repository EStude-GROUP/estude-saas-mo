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

Backend mặc định là `/api/v1` tại cổng `5000`, cùng host với Metro/Expo. Có thể đặt `EXPO_PUBLIC_API_URL` trong `.env` để dùng backend khác. Với URL localhost trong môi trường phát triển, app thay hostname bằng host Expo nhưng giữ nguyên cổng và đường dẫn đã cấu hình. Điện thoại và máy chạy backend phải kết nối được với nhau.

## Kết nối backend thật của workspace

Chạy từ thư mục `estude-backend`:

```bash
npm run dev:all
```

Lệnh này chạy API và worker Study Coach. Backend local hiện dùng cổng `5050` và MongoDB được cấu hình trong `.env` của backend. App mobile dùng `EXPO_PUBLIC_API_URL=http://localhost:5050/api/v1` trong `.env`; CORS backend cần cho phép `http://localhost:8094` khi xem bằng trình duyệt.

Chạy từ thư mục `estude-mo`:

```bash
npm run web -- --port 8094
```

Tải lại trang và đăng nhập bằng tài khoản học sinh trong database thật. Khi đổi API, khởi động lại Expo để nạp biến môi trường mới.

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
