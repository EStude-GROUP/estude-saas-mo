# EStude Mobile

Ứng dụng mobile cho giáo viên và sinh viên, xây dựng bằng Expo SDK 57, React Native, TypeScript và NativeWind.

## Chạy dự án

```bash
npm install
cp .env.example .env
npm start
```

Sau đó quét QR bằng Expo Go hoặc dùng `npm run android` / `npm run ios`.

> Với Android Emulator, đổi `EXPO_PUBLIC_API_URL` thành `http://10.0.2.2:5000/api/v1`. Thiết bị thật cần địa chỉ LAN của máy chạy backend, không dùng `localhost`.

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

- Đăng nhập với API EStude (`/auth/login`) và khôi phục phiên (`/auth/me`).
- Lưu access token bằng Expo SecureStore.
- Dashboard khác nhau cho `TEACHER` và `STUDENT`.
- Component tái sử dụng: nút, ô nhập, thẻ, avatar, layout màn hình và logo.
- Thiết lập NativeWind/Tailwind theo màu `brand-600` `#2269EF` cùng nền `#F4F8FC`.
