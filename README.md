# EStude Mobile

Ứng dụng mobile cho học sinh, giáo viên, phụ huynh và quản trị viên, xây dựng bằng Expo SDK 57, React Native, TypeScript và NativeWind.

## Chạy dự án

```bash
npm install
cp .env.example .env
npm start
```

Sau đó quét QR bằng Expo Go hoặc dùng `npm run android` / `npm run ios`.

Khi phát triển local, ứng dụng tự lấy host của Metro/Expo để kết nối backend ở cổng `5000`; không cần lưu cứng IP Wi-Fi vào `.env`. Chỉ đặt `EXPO_PUBLIC_API_URL` khi dùng API remote hoặc production.

## Kiểm tra mã nguồn

```bash
npm run typecheck
```

## Cấu trúc

```text
src/
├── components/       # Component UI tái sử dụng và layout
├── config/           # Biến môi trường và cấu hình ứng dụng
├── features/         # Các feature độc lập: auth, home, notifications
├── lib/              # HTTP client và secure storage
├── navigation/       # Điều phối trạng thái/màn hình gốc
├── theme/            # Token màu thương hiệu
└── types/            # Kiểu dữ liệu dùng chung
```

## Những gì đã có

- Đăng nhập đúng portal EStude (`/auth/{portal}/login`), refresh token và khôi phục phiên (`/auth/me`).
- Lưu access token bằng Expo SecureStore.
- Dashboard dùng dữ liệu thật, tự thay đổi cho `TEACHER`, `STUDENT`, `ADMIN` và `PARENT`.
- Bottom navigation gồm Trang chủ, Lớp học, Bài thi, Trao đổi và Cá nhân.
- Lớp/môn học, kỳ thi, chat lớp thời gian thực và danh sách phiên đăng nhập dùng lại backend hiện có.
- Component tái sử dụng: nút, ô nhập, thẻ, avatar, layout màn hình và logo.
- Ngôn ngữ thiết kế tối giản với surface trắng, accent tiết chế, card bo mềm và shadow nhẹ.

Chi tiết ánh xạ Web-to-Mobile và toàn bộ nhóm endpoint nằm trong [`docs/FEATURE_MAPPING.md`](docs/FEATURE_MAPPING.md).
