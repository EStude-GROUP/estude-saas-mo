# EStude Web-to-Mobile Feature Mapping

## Assignment / Submission / Grading (29/09/2026)

API/types cho Student Assignment đã IMPLEMENTED trong `src/features/learning/api/assignment-api.ts` và `src/types/assignment.ts`: active/history, detail, idempotent submit, upload session/confirm và private file access. Không thay đổi API course/content hiện có.

Native UI xem/nộp Assignment và Teacher grading trên Mobile: **DEFERRED**. Luồng hoàn chỉnh hiện nằm trên Web; không coi việc có API/types là đã hỗ trợ native submission. Không bổ sung Progress/AI trong task này.

Tài liệu này là nguồn tham chiếu cho việc chuyển tính năng từ Web sang Mobile. Mobile không định nghĩa API nghiệp vụ mới; mọi dữ liệu và thao tác đều dùng lại endpoint hiện có dưới `/api/v1`.

## Nguyên tắc điều hướng

Bottom navigation dành cho năm tác vụ có tần suất cao nhất: Trang chủ, Lớp học, Bài thi, Thông báo và Cá nhân. Trao đổi lớp học nằm trong menu mở rộng để giữ đủ năm tab trên màn hình nhỏ.

| Vai trò | Ưu tiên trên Trang chủ | Công cụ trong menu mở rộng |
| --- | --- | --- |
| Student | Lịch tuần, bài thi sắp tới và thông báo chưa đọc | Trao đổi lớp học, điểm/phân tích, học liệu, bảo mật |
| Teacher | Tổng quan lớp, bài cần xử lý, kỳ thi sắp tới | Học sinh, học liệu, ngân hàng câu hỏi, thiết lập bài thi |
| Admin | Chỉ số vận hành và cảnh báo | Người dùng, dữ liệu năm học, phân quyền, thiết lập hệ thống |
| Parent | Hồ sơ và kết quả của con | Học sinh liên kết, kết quả, bảo mật |

## Ánh xạ API và UI

### Xác thực và hồ sơ

| Web/backend | Mobile |
| --- | --- |
| `POST /auth/{portal}/login` | Chọn không gian Student/Teacher/Parent/Admin trước khi đăng nhập |
| `POST /auth/student/register` | Wizard đăng ký Student: thông tin cá nhân → tài khoản → xác nhận |
| `POST /auth/{portal}/refresh-token` | Tự khôi phục phiên; access token lưu bằng SecureStore |
| `GET /auth/me` | Header, cá nhân hóa vai trò và trang Cá nhân |
| `PATCH /auth/profile` | Wizard hồ sơ: liên hệ → thông tin cá nhân → địa chỉ |
| `POST`, `DELETE /auth/profile/avatar` | Chọn ảnh và xác nhận trước khi tải lên/xóa |
| `GET /auth/sessions` | Card danh sách thiết bị thay cho bảng |
| `DELETE /auth/{portal}/sessions/:id` | Action sheet xác nhận thu hồi phiên |
| `POST /auth/{portal}/logout`, `logout-all` | Đăng xuất một hoặc mọi thiết bị |
| `PATCH /auth/{portal}/change-password` | Wizard ba bước có chỉ báo độ mạnh mật khẩu |

### Dashboard và học tập

| Web/backend | Mobile |
| --- | --- |
| `GET /dashboard/overview` | Danh sách metric card dọc, cảnh báo và kỳ thi cho Teacher/Admin |
| `GET /exams`, `GET /notifications/me` | Trang chủ Student: bài thi sắp tới, thông báo gần đây và badge chưa đọc |
| Chưa có API thời khóa biểu/bài tập | Home hiển thị trạng thái chưa đồng bộ, không tạo dữ liệu giả; cần backend bổ sung contract lịch và deadline |
| `GET /users/me/children` | Danh sách card học sinh liên kết cho Parent |
| `GET /student/courses` | Card môn học, vạch màu mảnh theo môn |
| `GET /student/courses/:classId/:subjectId` | Đã triển khai: Môn → Topic → Lesson → Resource, mở/đóng từng cấp và làm mới |
| `GET /student/lesson-resources/:id/access` | Đã triển khai: kiểm tra quyền trên backend trước khi mở file/link bằng trình xem của thiết bị |
| `GET /student/materials/:id/{preview-url,download-url}` | Xem trước hoặc tải học liệu từ action sheet |
| `GET /teacher/assigned-classes` | Danh sách lớp giảng dạy, số học sinh và môn phụ trách |
| `GET /teacher/assigned-classes/:id` | Tổng quan một lớp |
| `GET /teacher/assigned-classes/:id/roster` | Danh sách học sinh dạng card, tìm kiếm cố định phía trên |
| `GET /teacher/students` | Danh sách học sinh được quản lý |

Backend chưa có endpoint thời khóa biểu. Lịch tuần trên Web hiện là dữ liệu giao diện mẫu, vì vậy Mobile không sao chép dữ liệu giả này vào luồng production.

### Học liệu và nội dung lớp

Cập nhật 2026-09-29: Student đã có màn CourseContentScreen và typing Lesson/Resource. Các luồng soạn Topic/Lesson, publish/archive của Teacher trong bảng dưới là ánh xạ dự kiến; hiện triển khai trên Web, chưa có UI soạn nội dung trên Mobile. API cũ topic.materials được giữ để tương thích client cũ.

| Backend | Mobile |
| --- | --- |
| `GET`, `POST /teacher/assigned-classes/:id/topics` | Timeline topic dọc; form tạo topic hai bước |
| `PATCH`, `DELETE /teacher/class-topics/:id` | Action sheet trên từng topic |
| `POST /teacher/class-topics/:id/materials/upload-url` | Chọn tệp → kiểm tra → tiến trình tải lên |
| `GET`, `POST /teacher/material-library[/upload-url]` | Thư viện card có tìm kiếm và bộ lọc dạng bottom sheet |
| `POST /teacher/material-library/assign` | Wizard chọn học liệu → lớp/môn → xác nhận |
| `POST /teacher/materials/:id/confirm` | Tự gọi sau khi upload thành công |
| `GET /teacher/materials/:id/{preview-url,download-url}` | Xem trước/tải xuống |
| `DELETE /teacher/materials/:id` | Dialog xác nhận |

### Bài thi, câu hỏi và AI

| Backend | Mobile |
| --- | --- |
| `GET /exams`, `GET /exams/:id` | Card bài thi và màn hình chi tiết |
| `POST`, `PATCH /exams` | Wizard: thông tin → câu hỏi → lịch & cài đặt → xem lại |
| `POST /exams/:id/publish`, `DELETE /exams/:id` | Action sheet có xác nhận |
| `GET /exams/:id/submissions` | Card bài nộp, lọc bằng chips |
| `POST /exams/:examId/attempts` | Mở phiên làm bài toàn màn hình |
| `GET`, `PATCH /exam-attempts/:id/answer`, `POST /exam-attempts/:id/submit` | Một câu mỗi màn hình, tự lưu đáp án, hẹn giờ/nộp tự động, phóng to ảnh đề |
| `POST`, `GET /exam-attempts/:id/study-analysis` | Phân tích theo section dọc |
| `POST /study-practice-sets/:id/{submit,retry}` | Luyện tập theo từng câu |
| `GET /study-practice-sets/:id/questions/:questionId/hint` | Hint dạng bottom sheet |
| CRUD `/question-bank` và `move-topic` | Card câu hỏi; chọn nhiều bằng selection mode |
| `/ai-questions/generate`, update, regenerate, approve, reject | Wizard tạo AI và hàng đợi duyệt dạng card |
| `/ai-question-settings/{system,me}` | Form nhóm theo section |
| `/teacher-settings/exam-defaults` | Cài đặt mặc định trong menu Teacher |

### Trao đổi lớp

| Backend | Mobile |
| --- | --- |
| `GET /classes/:classId/chat/messages` | Lịch sử tin nhắn theo lớp |
| Socket namespace `/class-chat` | `class:join`, `class:leave`, `class:message` dùng nguyên giao thức Web |
| `POST /classes/:classId/chat/attachments/upload-url` | Đính kèm tệp theo luồng chọn → upload → gửi |
| `GET /classes/chat/attachments/:id/url` | Mở ảnh/tệp đính kèm |

### Quản trị

Các bảng nhiều cột trên Web đều chuyển thành card list có search, filter chips và action sheet trên Mobile.

- Người dùng: toàn bộ `/users`, import/export/template, trạng thái và vai trò.
- Liên kết phụ huynh–học sinh: `/users/parent-student-links` và `/users/:parentId/children`.
- Năm học, học kỳ, môn, lớp và thành phần điểm: `/academic-years`, `/terms`, `/subjects`, `/classes`, `/grade-components`.
- Phân công giáo viên và sĩ số: `/subject-teacher-assignments`, `/classes/:id/teachers`, `/classes/:id/students`.
- Phân quyền động: `/permissions/me`, `/catalog`, `/policy`, `/users`, `/groups`.

Các form tạo/sửa dài phải dùng wizard, lưu trạng thái tạm giữa các bước và luôn có màn hình xem lại trước thao tác ghi dữ liệu.

## Design tokens

- Đồng bộ web: nền `#F4F8FC`, surface `#FFFFFF`, chữ chính `#12233F`, màu chủ đạo `#2269EF`.
- Toàn bộ nội dung dùng Inter với đầy đủ weight và bộ ký tự tiếng Việt như phiên bản web.
- Accent chỉ xuất hiện ở vạch 1–4 px, dot trạng thái, icon hoặc progress.
- Card bo góc 24 px, shadow nhẹ; không dùng viền đóng hộp làm mặc định.
- Section cách nhau bằng khoảng trắng lớn; nội dung liên tiếp dùng dashed divider màu `#E2E8F0`.
- Typography dùng sans-serif hệ thống, tiêu đề ExtraBold/Bold, metadata Regular với màu muted.
