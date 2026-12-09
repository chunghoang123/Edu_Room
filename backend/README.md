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

Mặc định chạy ở cổng **8080** với profile `dev`: tự tạo bảng và nạp dữ liệu mẫu (giống hệt dữ liệu giao diện đang dùng: 6 lớp, lịch tuần, 5 bài tập, 6 tệp, 5 việc cần làm, 5 hội thoại, 1 buổi học LIVE kèm khảo sát).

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
| `chung@eduroom.vn` | `Teacher123!` | Giáo viên (tài khoản giao diện tự đăng nhập) |
| `mai.anh@eduroom.vn`, `thu.ha@eduroom.vn`, `minh.quan@eduroom.vn`, `lan.phuong@eduroom.vn`, `duc.huy@eduroom.vn` | `Teacher123!` | Giáo viên các lớp còn lại |
| `student01@eduroom.vn` … `student28@eduroom.vn` | `Student123!` | Học sinh |
| `parent.minh@eduroom.vn` | `Parent123!` | Phụ huynh |

## Kiểm thử tự động

```bash
./mvnw test
```

Có 2 test luồng nghiệp vụ chạy trên H2 in-memory:

- `AuthAndClassFlowTest`: đăng nhập → xem lớp → đăng ký học sinh → ghi danh → tạo bài tập → nộp bài → chấm điểm; học sinh không tạo được lớp (403).
- `SessionAndPollFlowTest`: lịch tuần & trạng thái phòng LIVE → tạo khảo sát/bầu chọn (bầu lần hai bị từ chối) → bật ghi hình bị chặn khi thiếu đồng thuận BR-10 → bắt đầu/kết thúc buổi học.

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
| Xác thực | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Lớp học | `GET /api/classes?status=&q=`, `GET /api/classes/{id}`, `POST/PUT/DELETE /api/classes/{id}`, `POST /api/classes/{id}/enrollments`, `GET /api/classes/{id}/students` |
| Buổi học | `GET /api/sessions/week?date=`, `POST /api/sessions`, `POST /api/sessions/{id}/start|end|join`, `PATCH /api/sessions/{id}/attendance/me`, `GET /api/sessions/{id}/state`, chat: `GET/POST /api/sessions/{id}/messages` |
| Bài tập | `GET /api/assignments?q=&status=`, `POST /api/assignments`, `POST /api/assignments/{id}/submissions`, `GET /api/assignments/{id}/submissions`, `PATCH /api/assignments/submissions/{id}/grade` |
| Kho tài liệu | `GET /api/materials?q=&type=`, `POST /api/materials`, `DELETE /api/materials/{id}` |
| Việc cần làm | `GET /api/todos`, `POST /api/todos`, `PATCH /api/todos/{id}` (`{"done":true}`) |
| Tin nhắn | `GET /api/conversations`, `GET/POST /api/conversations/{id}/messages` |
| Khảo sát | `POST /api/sessions/{id}/polls`, `GET /api/polls/{id}`, `POST /api/polls/{id}/votes` |
| Đồng thuận & kiểm toán | `POST /api/consents`, `GET /api/consents/mine`, `GET /api/audit-logs` (ADMIN) |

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

**Đã có ở MVP này:** xác thực JWT + refresh xoay vòng, RBAC theo vai trò, lớp/ghi danh, buổi học + điểm danh + trạng thái giơ tay/micro/camera, đồng thuận ghi hình (BR-10), bài tập/nộp/chấm, kho tài liệu (mới lưu metadata), việc cần làm, hội thoại + chat buổi học, khảo sát, nhật ký kiểm toán, OpenAPI.

**Chưa làm (đúng lộ trình phân giai đoạn của SRS):**

- WebSocket thời gian thực cho chat/bảng trắng/poll — hiện giao diện lấy trạng thái phòng học qua `GET /api/sessions/{id}/state` (polling).
- WebRTC SFU (Mediasoup/Janus) cho video thật; Redis cache/khóa phân tán; lưu nội dung tệp và ghi hình lên S3-compatible storage (hiện chỉ lưu metadata + dung lượng).
- Bảng EXAM_ANSWERS và các bảng giai đoạn 2–3 của SRS (32 bảng lõi): AI tóm tắt/chấm bài, gói dịch vụ/thanh toán, API_KEYS/WEBHOOKS.
- Migration cơ sở dữ liệu có phiên bản (Flyway) thay cho `ddl-auto: update`; JWT HS256 tự cài cho MVP — production nên chuyển sang thư viện JOSE chuẩn và xoay khóa định kỳ.
- Frontend mới nối API thật cho danh sách/tạo lớp và việc cần làm; các trang Lịch dạy/Bài tập/Kho tài liệu/Tin nhắn/Phòng học vẫn đọc dữ liệu mẫu dù endpoint đã sẵn sàng.
