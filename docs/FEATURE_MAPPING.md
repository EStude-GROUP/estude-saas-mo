# Ánh xạ chức năng học sinh Web → Mobile

Phạm vi: các trang học sinh của `estude-frontend`. App chỉ đăng nhập và khôi phục phiên học sinh; tài khoản được nhà trường cấp, không có luồng tự đăng ký. Tất cả endpoint bên dưới nằm dưới `/api/v1`; mobile không định nghĩa API nghiệp vụ mới. Giao diện được chuyển thành màn hình native, danh sách thẻ, bộ lọc và điều hướng nội bộ thay cho URL trình duyệt.

## Điều hướng và quyền

Sáu tab chính: Trang chủ, Lớp học, Bài thi, Lịch, Thông báo, Cá nhân. Menu và lối tắt mở Bài tập, Chat lớp, Sổ điểm, Lộ trình học, Ôn tập và Study Coach. Chi tiết môn, bài thi, phân tích, bài luyện và tài liệu có ngăn xếp quay lại. Lịch mở bài thi bằng ngăn xếp này, giữ luồng làm bài, kết quả và phân tích. Khi làm bài thi, app ẩn thanh tab và xác nhận trước khi rời màn hình.

`StudentWorkspace` và `studentRouteFromUrl` ánh xạ các action URL của thông báo/lộ trình vào màn hình tương ứng, giữ class/subject/material context. Chỉ đường dẫn học sinh được hỗ trợ mới được mở; URL ngoài không điều khiển điều hướng. Đây là điều hướng nội bộ, chưa cấu hình Universal Links/App Links cấp hệ điều hành.

`GET /permissions/me` được tải lại khi app hoạt động và định kỳ. Màn hình học tập dùng `learning.read`, Study Coach/lộ trình/ôn tập dùng `study.read`, thông báo dùng `notifications.read`. Backend tiếp tục kiểm tra quyền của từng request.

## Trang chủ, môn học và sổ điểm

| Trang web                              | Màn hình mobile      | API chính / hành vi                                                                                                    |
| -------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `/student`, `/student/dashboard`       | `HomeScreen`         | `/users/me/student-overview`, `/student/courses`, `/exams`, `/notifications/me`; môn học, kỳ thi, thông báo và lối tắt |
| `/student/courses`                     | `CoursesScreen`      | `GET /student/courses`; danh sách/tìm kiếm môn của học sinh                                                            |
| `/student/courses/:classId/:subjectId` | `CourseDetailScreen` | `GET /student/courses/:classId/:subjectId`; tổng quan, học liệu, bài thi, ôn tập và chat lớp                           |
| Học liệu của môn                       | `CourseDetailScreen` | `GET /student/materials/:id/preview-url`, `/download-url`; xem bằng trình đọc, tải/chia sẻ file native                 |
| `/student/grades`                      | `GradesScreen`       | `GET /gradebooks/students/me`; năm học, lớp, học kỳ/cả năm, điểm thành phần, mức đánh giá, điều chỉnh và nhận xét      |

Điểm `0` được giữ nguyên; chưa đủ đánh giá không hiển thị thành `0`. Đánh giá Đạt/Chưa đạt và điểm số được trình bày theo contract backend. Contract sổ điểm giữ cả điểm thành phần và các activity grade đã công bố; backend lọc quyền và trạng thái công bố.

Tab **Bài học & tiến độ** trong `CourseDetailScreen` dùng `CourseContentScreen`: Topic → Lesson → Resource, nội dung bài học, tiến độ tổng/mỗi chủ đề/mỗi hoạt động, `GET /student/courses/:classId/:subjectId/progress`, `GET /student/lesson-resources/:id/access` và `POST /student/lessons/:id/complete`. Học liệu legacy tiếp tục dùng preview URL. Các tab tổng quan, học liệu tải/chia sẻ, bài thi, ôn tập và chat lớp được giữ.

## Lịch học tập và bài tập

`CalendarScreen` dùng `GET /student/calendar?from=...&to=...`, lọc theo ngày/tháng và múi giờ backend, hiển thị hạn bài tập và khoảng thời gian bài thi. Có thể mở chi tiết bài tập qua `assignmentApi.detail` và mở bài thi trong app. Đây là dữ liệu backend, không dùng thời khóa biểu mẫu.

`AssignmentsScreen` và `AssignmentDetailScreen` hỗ trợ danh sách active/history, lọc theo bài học, nội dung văn bản, chọn/upload/confirm file, nộp và nộp lại với idempotency key riêng từng học sinh/nội dung. Lịch và tiến độ bài học mở thẳng màn hình này. Giới hạn 5 file, 10 MB/file và tổng 25 MB; file riêng tư dùng access URL từ backend. Quyền `learning.submit`, miễn bài, hạn nhận bài, lịch sử và điểm/nhận xét đã công bố được tôn trọng. UI chấm bài và soạn/publish/archive của giáo viên không thuộc phạm vi app học sinh.

Điểm danh hỗ trợ `NOT_MARKED`, `PRESENT`, `ABSENT`, `LATE`, `EXCUSED`, `LEAVE`, ghi chú và giờ buổi học. Các API quản lý buổi, lưu/chốt/mở lại kèm version từ nhánh LMS được giữ; app tiếp tục chỉ cho học sinh đăng nhập.

## Bài thi và ôn tập

| Trang web / chức năng                       | Màn hình mobile              | API / hành vi                                                                                                                                                        |
| ------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/student/exams`, `/student/exams/:id`      | `ExamsScreen`                | `GET /exams`, `/exams/:id`; tìm kiếm/lọc, lịch thi, cài đặt, mã truy cập, lượt hiện tại                                                                              |
| `/student/attempts/:id`                     | Màn hình làm bài             | `POST /exams/:id/attempts`, `GET /exam-attempts/:id`, `PATCH /exam-attempts/:id/answer`; một/nhiều đáp án, tự luận, ảnh, đánh dấu câu, tự lưu                        |
| Nộp bài / hết giờ                           | Màn hình làm bài             | `POST /exam-attempts/:id/submit`; gửi cả đáp án, khóa thao tác trùng, retry khi lỗi; hạn thi tính từ thời điểm tuyệt đối                                             |
| `/student/attempts/:id/result`              | Kết quả bài thi              | Điểm, câu đúng/sai, tự luận chưa chấm, nhận xét và đáp án theo quyền công bố của bài thi                                                                             |
| `/student/review`                           | `ExamReviewScreen`           | `/users/me/student-overview`; chọn lượt có điểm tốt nhất mỗi bài, loại bài chưa chấm/đạt 100%, ưu tiên dưới 50%, tìm kiếm tiếng Việt không dấu, mở kết quả/phân tích |
| `/student/attempts/:id/study`               | `StudyAnalysisScreen`        | `GET/POST /exam-attempts/:id/study-analysis`, `POST .../retry`; chỉ tạo phân tích mới khi GET trả 404                                                                |
| Lý thuyết và hoạt động                      | `StudyAnalysisScreen`        | Các chủ đề, điểm yếu, nguồn/trang tài liệu, hồ sơ học tập, lộ trình gợi ý; `GET .../study-activity`, `POST .../materials/:id/open`, `POST .../views/:id/close`       |
| Phản hồi nội dung AI                        | Phân tích / bài luyện        | `POST .../study-analysis/feedback`; tổng quan, chẩn đoán điểm yếu, gợi ý ôn tập và từng câu hỏi                                                                      |
| `/student/study-coach/practice/:attemptId`  | Phân tích → `PracticeScreen` | `GET /study-practice-sets/:id`, `POST .../start`; chế độ dễ có gợi ý, khó có giới hạn thời gian                                                                      |
| Nộp/luyện lại/gợi ý                         | `PracticeScreen`             | `POST .../submit`, `POST .../retry`, **POST** `.../questions/:questionId/hint`; luyện lại câu sai hoặc vùng kiến thức                                                |
| `/student/study-coach/practice-results/:id` | `PracticeResultScreen`       | `GET /study-practice-attempts/:id`; xem lượt đã nộp, đáp án/giải thích và lịch sử                                                                                    |

Bản nháp bài thi được tách theo học sinh và lượt làm, giữ giữa các lần mở lại và xóa sau khi nộp thành công. Native dùng file trong thư mục riêng của app; web dùng localStorage. Chế độ luyện khó sử dụng `startedAt`, tối thiểu 5 phút hoặc 2 phút/câu như frontend; hết giờ khóa đáp án và yêu cầu nộp bài. Câu hỏi bị giáo viên bác bỏ không được bắt đầu/luyện lại.

Trình đọc tài liệu bên ngoài ghi nhận mở/đóng nhưng không suy đoán thời gian đọc chủ động. Các chỉ số hoạt động khác hiển thị theo dữ liệu backend.

## Lộ trình học

| Trang web / chức năng                  | Mobile / API                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/student/learning-plans`              | `LearningPlansScreen`; `GET /learning-plans/me`, tìm kiếm/lọc trạng thái, hạn và tiến độ                     |
| `/student/learning-plans/:id`          | `LearningPlanDetailScreen`; `GET /learning-plans/:id`, nhiệm vụ/học liệu/lý thuyết/lịch sử                   |
| Bắt đầu nhiệm vụ                       | `POST /learning-plans/:id/tasks/:taskId/start`; mở action URL đúng màn hình                                  |
| Xác nhận đọc tài liệu                  | `POST .../tasks/:taskId/complete`; xác nhận trước khi hoàn thành                                             |
| `/student/learning-plans/:id/practice` | Lộ trình → `PracticeScreen`; lộ trình theo học liệu yêu cầu hoàn thành nhiệm vụ MATERIAL trước khi luyện     |
| Báo khó khăn / phản hồi giáo viên      | `POST .../tasks/:taskId/difficulty`, `GET .../support-requests`, `POST .../support-requests/:requestId/read` |
| Theo dõi tiến bộ                       | `GET .../improvement`; baseline, đánh giá sau học/ghi nhớ, so sánh, nhận xét và mở bài thi/kết quả           |

## AI Study Coach

| Trang web / chức năng                           | Mobile / API                                                                                                                                                                |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/student/study-coach`                          | `StudyCoachHomeScreen`; capabilities, thư viện có tìm kiếm/lọc/phân trang, tổng quan mastery, ôn tập bài thi                                                                |
| Tải PDF                                         | `StudyCoachUploadScreen`; môn học, `POST /study-coach/materials/upload-url`, PUT signed URL, `POST .../:id/confirm`                                                         |
| `/student/study-coach/materials/:id`            | `StudyCoachMaterialDetailScreen`; metadata, nguồn, process/reprocess/cancel, xóa tài liệu FAILED/CANCELLED với xác nhận                                                     |
| `.../knowledge-map`                             | `StudyCoachKnowledgeMapScreen`; `GET .../knowledge-map`; chủ đề, khái niệm và quan hệ thể hiện bằng thẻ có thể mở rộng                                                      |
| `.../flashcards`, `/student/review/flashcards`  | `FlashcardsScreen`; DUE/ALL, phạm vi tài liệu, lật thẻ/gợi ý/nguồn, đánh giá 1–4, lưu phiên và retry idempotent; `/study-coach/flashcards/:id/review`, `/sessions/complete` |
| `.../quiz`, `/student/review/quiz`              | `StudyCoachQuizScreen`; danh sách, tiếp tục lượt, một/nhiều đáp án, đúng-sai, điền khuyết, đánh dấu, xác nhận đáp án/nộp bài, kết quả/lịch sử                               |
| Xuất quiz                                       | `GET /study-coach/quizzes/:id/export`; tạo PDF chỉ gồm đề bằng Expo Print, chia sẻ native / in từ trình duyệt                                                               |
| `.../mastery`, `/student/study-coach/mastery`   | `StudyCoachMasteryScreen`; `GET /study-coach/mastery`, bộ lọc trạng thái/tài liệu, bằng chứng và độ khó                                                                     |
| `.../insights`, `/student/study-coach/insights` | `StudyCoachInsightsScreen`; phạm vi học sinh/tài liệu, tiếng Việt/Anh, tạo/tạo lại, polling, hành động mở đúng ngữ cảnh                                                     |

Quiz dùng API start/attempt/answers/submit/history, không tự kết luận đúng/sai khi chưa nộp. Các client event ID được giữ khi retry. Quiz giữ lựa chọn nhiều đáp án/điền khuyết chưa xác nhận khi chuyển câu; một đáp án được xác nhận ngay như web. Flashcards và cờ câu quiz được lưu theo người dùng và ngữ cảnh tương ứng. Các tài liệu được tải đủ các trang backend, tránh bỏ sót khi thư viện có hơn 100 tài liệu.

## Chat, thông báo và tài khoản

| Chức năng                  | Mobile / API                                                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat lớp                   | `ChatScreen`; lịch sử trước/sau cursor, namespace `/class-chat`, join/leave/message/ack, loại trùng và sắp xếp tin                                                   |
| Đính kèm                   | Tối đa 5 file, mỗi file 10 MB, kiểm tra loại file; signed upload URL và `/classes/chat/attachments/:id/url`                                                          |
| `/student/activity`        | `ActivityScreen`; `/notifications/me`, PATCH read, mở action URL; `/attendance/me` cho điểm danh                                                                     |
| Đăng nhập                  | `/auth/student/login`; tài khoản học sinh do nhà trường cấp, không hỗ trợ tự đăng ký                                                                                 |
| Quên mật khẩu              | `PasswordRecoveryScreen`; POST `/auth/student/password-reset/request` gửi OTP đến email đã lưu, `/confirm` đặt lại mật khẩu và thu hồi phiên                         |
| Đăng nhập lần đầu          | `FirstLoginSetupModal`; POST `/auth/student/first-login/request-otp`, `/complete`; bắt đổi mật khẩu mặc định và xác thực email bằng OTP trước khi mở dữ liệu học tập |
| Hồ sơ/avatar               | PATCH `/auth/profile` sửa email/điện thoại; POST/DELETE `/auth/profile/avatar`, kiểm tra ảnh tối đa 2 MB                                                             |
| Mật khẩu/thiết bị          | PATCH `/auth/student/change-password`; GET `/auth/sessions`, DELETE phiên; logout/logout-all                                                                         |
| `/student/forgot-password` | Hướng dẫn liên hệ nhà trường; backend chưa có API recovery, trang web hiện là luồng mô phỏng                                                                         |

`requiresFirstLoginSetup` từ login hoặc `/auth/me` mở popup bắt buộc; app tạm dừng tải quyền/dữ liệu học tập. OTP có hiệu lực 10 phút; đổi email trong popup phải xác minh lại. Hoàn tất buộc đăng nhập lại. SMTP chỉ cấu hình tại backend, xem `estude-backend/docs/account-email-otp.md`.

Token native lưu bằng SecureStore; web dùng sessionStorage. Refresh token theo portal, gộp request refresh đồng thời, thử lại request một lần; đăng xuất giữa lúc refresh không khôi phục phiên cũ.

## Phạm vi còn cần xác nhận

- Kiểm thử trên Android/iPhone thật, đặc biệt bàn phím, background/resume, file picker, tải/chia sẻ PDF, avatar và socket khi đổi mạng.
- Universal Links/App Links và push notification hệ điều hành chưa thuộc lần chuyển đổi này; app có danh sách thông báo backend.
- Thời khóa biểu tiết/phòng học cần backend; lịch hạn bài tập/bài thi và khôi phục mật khẩu bằng email OTP đã có API. Các chức năng mới của giáo viên/admin/phụ huynh không nằm trong phạm vi migration học sinh.

Kiểm tra mobile bằng `npm run typecheck`, `npm run test:student` và `npm run export:check`.

## Đồng bộ logic frontend ngày 06/10/2026

Đối chiếu frontend `2f8a05b` và thay đổi OTP hiện có trong workspace. App sử dụng API backend trực tiếp; fixture tài khoản/bài làm chỉ tồn tại trong tests.

- Bài thi: `canStart`, `canResume`, `historyOnly`, `reviewRequired` từ backend điều khiển bắt đầu, sửa, lưu và nộp. Autosave tuần tự với `clientSequence`, bỏ giá trị cũ đang chờ gửi, ưu tiên đáp án server mới hơn bản nháp và dừng hàng đợi sau khi nộp/rời màn hình. Bản nháp giữ theo học sinh/lượt thi.
- Kết quả: phân biệt chờ chấm tự luận, điểm chưa công bố và điểm chính thức; nhận xét tự luận, câu hỏi lỗi được xử lý, ngưỡng đạt và đáp án theo dữ liệu server.
- Lộ trình MATERIAL: `/student/learning-plans/:id/practice` mở đúng bài luyện. Lý thuyết, câu từng làm sai, dẫn chứng, tài liệu nguồn và ngưỡng đạt hiện trong bài luyện; cập nhật lộ trình sau thao tác để nhận trạng thái hoàn thành mới.
- Thông báo: feed dùng chung, cập nhật mỗi 60 giây khi app hoạt động và khi quay lại app; đánh dấu đọc cập nhật badge/danh sách. Nhắc ôn tập có popup và nhớ bỏ qua trong phiên; không chen vào màn thi/bài luyện hoặc bắt buộc thiết lập tài khoản. Action URL mở đúng bài tập, môn, tài liệu, bài luyện và trang thiết bị đăng nhập.
- Môn học: tìm không dấu theo tên/mã môn/lớp/giáo viên, tên môn tiếng Việt và sắp xếp theo môn/mã môn/mã lớp.

`npm run test:student` chạy các kiểm thử contract/logic và màn hình với React renderer cùng phiên bản React của app. API/native surfaces được thay bằng fixture trong tiến trình test; không ghi dữ liệu thử vào backend. `npm run export:check` kiểm tra bundle Android, iOS và web; vẫn cần kiểm thử file picker và background/resume trên điện thoại thật.
