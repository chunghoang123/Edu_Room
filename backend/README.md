# EduRoom Backend API

REST API Spring Boot cho hệ thống EduRoom, xây dựng theo SRS (`backend` ở cột kiến trúc của tài liệu).

## Công nghệ

- **Java 21 + Spring Boot 4.2** (dòng 3.5 đã hết hỗ trợ OSS từ 30/06/2026 — xem mục 13 trong báo cáo kiểm tra SRS)
- Spring WebMVC, Spring Data JPA (Hibernate), Spring Security + JWT (HS256) kèm refresh token
- **Dev:** H2 dạng file (`./data/eduroom`) + dữ liệu mẫu — chạy ngay không cần cài thêm gì
- **Prod:** PostgreSQL 16 qua Docker Compose (khớp SRS), schema tự tạo bằng `ddl-auto: update` ở MVP
- OpenAPI 3 / Swagger UI bằng springdoc-openapi; kiểm chứng bằng JUnit 5 + MockMvc

Repo đã kèm **Maven Wrapper** (`mvnw`) — không cần cài Maven trước.

## Chạy thử (dev)

Cần JDK 21 (ví dụ Temurin 21). Trong thư mục `backend/`:

```bash
./mvnw spring-boot:run
```

Mặc định chạy ở cổng **8080** với profile `dev`: tự tạo bảng và nạp dữ liệu mẫu (giống hệt dữ liệu giao diện đang dùng: 6 lớp, lịch tuần, 5 bài tập, 6 tệp, 5 việc cần làm, 5 hội thoại, 1 buổi học LIVE kèm khảo sát). Với H2 dạng file, `spring.sql.init.mode=always` chạy `db/dev-migration.sql` idempotent để nâng cấp schema cũ trước khi Hibernate `ddl-auto: update`.

Nếu cổng 8080 trên máy bạn đã có tiến trình khác chiếm, đổi cổng bằng biến môi trường, frontend đi kèm cũng cần biết cổng đó:

```bash
# terminal 1: backend ở cổng 18080
SERVER_PORT=18080 ./mvnw spring-boot:run

# terminal 2: frontend proxy /api tới cổng 18080 thay vì 8080
cd ..
VITE_API_PROXY_TARGET=http://localhost:18080 npm run dev
```

Swagger UI: <http://localhost:8080/swagger-ui.html> (đổi cổng theo `SERVER_PORT`).

## Tài khoản mẫu (chỉ dev/test)

| Email | Mật khẩu | Vai trò |
| --- | --- | --- |
| `admin@eduroom.vn` | `Admin123!` | Quản trị viên |
| `chung@eduroom.vn` | `Teacher123!` | Giáo viên (dữ liệu mẫu đầy đủ) |
| `mai.anh@eduroom.vn` | `Teacher123!` | Giáo viên; org-ADMIN của tổ chức demo (trang Quản trị tổ chức) |
| `thu.ha@eduroom.vn`, `minh.quan@eduroom.vn`, `lan.phuong@eduroom.vn`, `duc.huy@eduroom.vn` | `Teacher123!` | Giáo viên các lớp còn lại |
| `assistant@eduroom.vn` | `Assistant123!` | Trợ giảng (thành viên tổ chức demo) |
| `student01@eduroom.vn` … `student28@eduroom.vn` | `Student123!` | Học sinh |
| `parent.minh@eduroom.vn` | `Parent123!` | Phụ huynh |

## Kiểm thử tự động

```bash
./mvnw test
```

Có 5 test class luồng nghiệp vụ (12 test) chạy trên H2 in-memory:

- `AuthAndClassFlowTest`: đăng nhập → xem lớp → đăng ký học sinh → ghi danh → tạo bài tập → nộp bài → chấm điểm; học sinh không tạo được lớp (403).
- `BusinessRulesFlowTest`: kiểm tra quy tắc MVP — quyền theo tổ chức, điểm danh, công bố điểm và các ràng buộc nghiệp vụ chính.
- `SessionAndPollFlowTest`: lịch tuần & trạng thái phòng LIVE → tạo khảo sát/bầu chọn (bầu lần hai bị từ chối) → bật ghi hình bị chặn khi thiếu đồng thuận BR-10 → bắt đầu/kết thúc buổi học.
- `SecurityAndReportFlowTest`: mời thành viên không leo thang quyền toàn cục, `@PreAuthorize` trả 403 đúng chuẩn, báo cáo điểm danh theo tổ chức, phụ huynh chưa liên kết thấy 0 lớp.
- `P0LegalFlowTest` (SRS v1.2): ngày sinh/nhóm tuổi khi đăng ký, Consent người giám hộ theo tổ chức + ghi hộ chỉ org-ADMIN, cờ ghi hình/AI của tổ chức, thông báo in-app cho sự kiện lớp.

## Chạy bằng Docker (PostgreSQL)

```bash
docker compose up --build          # backend :8080, PostgreSQL :5432
BACKEND_PORT=18080 docker compose up --build   # nếu cổng 8080 bận
docker compose down -v             # dừng và xoá dữ liệu mẫu
```

Biến môi trường chính: `SPRING_DATASOURCE_*` (chỉ đặt khi không dùng compose), `EDUROOM_JWT_SECRET` (**bắt buộc đổi khi triển khai thật**, tối thiểu 32 ký tự), `SEED_ENABLED` (mặc định `true` ở dev, `false` ở prod nếu không đặt trong compose), `CORS_ALLOWED_ORIGINS`.

## API chính

| Nhóm | Endpoint tiêu biểu |
| --- | --- |
| Xác thực | `POST /api/auth/register` (STUDENT bắt buộc `dateOfBirth`), `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `GET /api/auth/me`, `PATCH /api/auth/me` (tự bổ sung ngày sinh) |
| Tổ chức & khóa học | `GET /api/organizations/mine`, `GET/POST /api/organizations`, `PATCH /api/organizations/{id}/settings` (org-ADMIN: timezone, `allowRecording`, `allowAi`, `recordingRetentionDays`), `GET/POST /api/organizations/{id}/members`, `GET/POST /api/organizations/{id}/courses`, `PATCH /api/organizations/courses/{courseId}` |
| Lớp học | `GET /api/classes?status=&q=`, `GET /api/classes/{id}`, `POST/PUT/DELETE /api/classes/{id}`, `POST /api/classes/{id}/enrollments`, `DELETE /api/classes/{id}/enrollments/{studentId}`, `GET /api/classes/{id}/students` |
| Buổi học | `GET /api/sessions/week?date=`, `POST /api/sessions`, `POST /api/sessions/{id}/start|end|cancel|join|leave`, `PATCH /api/sessions/{id}/attendances/{userId}`, `PATCH /api/sessions/{id}/attendance/me`, `GET /api/sessions/{id}/attendances`, `GET /api/sessions/{id}/state`, chat: `GET/POST /api/sessions/{id}/messages` |
| Báo cáo điểm danh | `GET /api/reports/attendance/classes/{classId}`, `GET /api/reports/attendance/students/{studentId}` |
| Bài tập | `GET /api/assignments?q=&status=`, `POST /api/assignments`, `POST /api/assignments/{id}/submissions`, `GET /api/assignments/{id}/submissions`, `PATCH /api/assignments/submissions/{id}/grade`, `PATCH /api/assignments/{id}/publish` |
| Kho tài liệu | `GET /api/materials?q=&type=`, `POST /api/materials`, `DELETE /api/materials/{id}` |
| Việc cần làm | `GET /api/todos`, `POST /api/todos`, `PATCH /api/todos/{id}` (`{"done":true}`) |
| Tin nhắn | `GET /api/conversations`, `GET/POST /api/conversations/{id}/messages` |
| Khảo sát | `POST /api/sessions/{id}/polls`, `GET /api/polls/{id}`, `POST /api/polls/{id}/votes` |
| Đồng thuận & kiểm toán | `POST /api/consents` (người giám hộ cho trẻ <16; org-ADMIN ghi hộ bằng `subjectUserId` + `organizationId`), `GET /api/consents/mine`, `GET /api/consents/organization/{id}` (org-ADMIN của tổ chức hoặc ADMIN hệ thống), `GET /api/audit-logs` + `GET /api/audit-logs/export` (ADMIN hệ thống mọi phạm vi; org-ADMIN chỉ với `organizationId` của tổ chức mình quản lý) |
| Thông báo | `GET /api/notifications?unreadOnly=`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all` |

Quy ước lỗi thống nhất: `{ "code": "...", "message": "...", "fieldErrors": {...} | null }`.

## Cấu trúc thư mục

```
src/main/java/com/eduroom/backend/
├── EduRoomApplication.java
├── config/      BackendProperties, SecurityConfig, OpenApiConfig, DataInitializer (dữ liệu mẫu)
├── security/    JwtService (HS256), JwtAuthFilter, AppUserPrincipal, CurrentUser
├── domain/      Các thực thể JPA (User, SchoolClass, ClassSession, Assignment, ...)
├── repository/  Spring Data JPA repositories
├── service/     Nghiệp vụ + DTO (trả về đúng định dạng giao diện đang dùng)
├── web/         REST controllers (kèm validation tiếng Việt)
└── common/      BaseEntity (created/updated/deleted_at), ApiException, TimeFormatter
```

## Phạm vi MVP và phần còn lại theo SRS

**Đã có ở MVP này:** xác thực JWT + refresh xoay vòng (kèm quên/đặt lại/đổi mật khẩu), ngày sinh và xác minh nhóm tuổi khi đăng ký học sinh, RBAC theo vai trò và theo tổ chức, tổ chức (kèm cài đặt timezone/cờ ghi hình/AI/thời hạn lưu)/khóa học/lớp/ghi danh, buổi học + điểm danh thủ công & tự động + hủy buổi, báo cáo điểm danh, đồng thuận ghi hình theo tổ chức và người giám hộ (BR-10), bài tập/nộp/chấm/công bố điểm, kho tài liệu (mới lưu metadata), việc cần làm, hội thoại + chat, khảo sát, thông báo trong ứng dụng cho sự kiện lớp, nhật ký kiểm toán, OpenAPI.

**Chưa làm (đúng lộ trình phân giai đoạn của SRS v1.2 — 34 bảng lõi + 3 bảng mở rộng):**

- WebSocket thời gian thực cho chat/bảng trắng/poll — hiện giao diện lấy trạng thái phòng học qua `GET /api/sessions/{id}/state` (polling).
- WebRTC SFU (Mediasoup/Janus) cho video thật; Redis cache/khóa phân tán; lưu nội dung tệp và ghi hình lên S3-compatible storage (hiện chỉ lưu metadata + dung lượng).
- Phân hệ thi trực tuyến (QUESTIONS/EXAMS/EXAM_ATTEMPTS/EXAM_ANSWERS) và gói dịch vụ/thanh toán (PLANS/SUBSCRIPTIONS/PAYMENTS); AI tóm tắt/chấm bài, API_KEYS/WEBHOOKS; liên kết phụ huynh–học sinh (PARENT_LINKS, GĐ2); gửi email thật cho thông báo (đợt này chỉ kênh IN_APP); job xóa ghi hình hết hạn theo `recordingRetentionDays`.
- Migration cơ sở dữ liệu có phiên bản (Flyway) thay cho `ddl-auto: update` + script `db/dev-migration.sql` cho DB dev cũ; JWT HS256 tự cài cho MVP — production nên chuyển sang thư viện JOSE chuẩn và xoay khóa định kỳ.
- Frontend đã nối API thật cho đăng nhập/đăng ký (kèm ngày sinh)/quên mật khẩu, tổng quan, lịch dạy, lớp học, bài tập, kho tài liệu, tin nhắn và chuông thông báo. Phòng học trực tuyến lấy danh sách người tham gia từ API, nhưng slide/bảng trắng/video vẫn là mô phỏng frontend và chưa có WebRTC.
