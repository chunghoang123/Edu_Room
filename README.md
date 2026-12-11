# EduRoom · MVP không gian dạy học số

EduRoom là không gian dạy và học gồm giao diện React và REST API Spring Boot, bám theo
SRS v1.2. Bản MVP hiện tại tập trung vào luồng dạy học cốt lõi: tổ chức → khóa học/lớp →
buổi học & điểm danh → bài tập & chấm điểm → tài liệu, tin nhắn, và đã bổ sung nhóm P0
pháp lý của v1.2 (ngày sinh và nhóm tuổi học sinh, đồng thuận người giám hộ theo tổ chức,
cờ ghi hình/AI của tổ chức) cùng thông báo trong ứng dụng.

## Công nghệ

- **Frontend:** React 19 + TypeScript, Vite, CSS thuần với design tokens theo hệ EduRoom Studio (Stitch,
  xem `docs/stitch-reference/`): palette MD3 cobalt/marigold, font Plus Jakarta Sans/Be Vietnam Pro/JetBrains Mono,
  icon Material Symbols Outlined.
- **Backend:** Java 21 + Spring Boot 4.2, Spring Security + JWT (access/refresh token),
  Spring Data JPA, H2 cho dev và PostgreSQL cho prod.
- **Kiểm thử:** JUnit 5 + MockMvc trên H2 in-memory.

## Chạy local

Yêu cầu: JDK 21, Node.js 20+.

```bash
# Terminal 1 — backend (cổng 8080, profile dev, H2 dạng file)
cd backend
./mvnw spring-boot:run
# Windows: mvnw.cmd spring-boot:run

# Terminal 2 — frontend (cổng 5173)
npm install
npm run dev
```

Mở <http://localhost:5173>. Frontend gọi API qua proxy Vite `/api` → `http://localhost:8080`.

Nếu cổng 8080 bận:

```powershell
# PowerShell
$env:SERVER_PORT=18080; cd backend; .\mvnw.cmd spring-boot:run
# Terminal khác
$env:VITE_API_PROXY_TARGET="http://localhost:18080"; npm run dev
```

- Swagger UI: <http://localhost:8080/swagger-ui.html>
- Health check: <http://localhost:8080/actuator/health>
- Dev DB: `backend/data/eduroom.mv.db`. Khi khởi động, `db/dev-migration.sql` tự bổ sung
  cột/bảng còn thiếu (idempotent) trước khi Hibernate chạy `ddl-auto: update`.

## Tài khoản mẫu (dev)

| Email | Mật khẩu | Vai trò |
| --- | --- | --- |
| `chung@eduroom.vn` | `Teacher123!` | Giáo viên (có lớp và dữ liệu mẫu) |
| `mai.anh@eduroom.vn` | `Teacher123!` | Giáo viên, đồng thời là org-ADMIN của tổ chức demo (thấy mục Quản trị tổ chức) |
| `assistant@eduroom.vn` | `Assistant123!` | Trợ giảng (giao diện nhóm giáo viên) |
| `student01@eduroom.vn` | `Student123!` | Học sinh |
| `admin@eduroom.vn` | `Admin123!` | Quản trị viên |

Các giáo viên khác dùng chung `Teacher123!`, học sinh `student02@…` đến `student28@…`
dùng `Student123!`. Danh sách đầy đủ ở `backend/README.md`.

## Chức năng đã nối API thật

- **Xác thực:** đăng nhập, đăng ký giáo viên/học sinh, quên mật khẩu (trả mã reset ở dev),
  đặt lại mật khẩu, đổi mật khẩu, tự refresh token khi hết hạn, đăng xuất.
- **Tổng quan:** lớp đang dạy, việc cần làm, lịch hôm nay và tiến độ tuần từ dữ liệu thật.
- **Lịch dạy:** `GET /sessions/week?date=`, chuyển tuần, hiển thị buổi live/đã hủy.
- **Lớp học:** danh sách, tìm kiếm/lọc, tạo lớp, xem chi tiết lớp.
- **Bài tập:** danh sách, trạng thái chấm, tiến độ nộp, số bài nộp muộn; backend có chấm điểm
  và công bố điểm.
- **Kho tài liệu:** metadata tệp từ `/materials` (chưa upload lên S3).
- **Tin nhắn:** danh sách hội thoại, tải tin nhắn, gửi tin nhắn mới.
- **Phòng học trực tuyến:** giao diện MVP (slide, chat, khảo sát, mic/camera/giơ tay);
  danh sách người tham gia lấy từ API, video và bảng trắng vẫn là mô phỏng, chưa có WebRTC.
- **Pháp lý P0 (SRS v1.2):** ngày sinh/nhóm tuổi khi đăng ký học sinh, đồng thuận ghi hình
  của người giám hộ theo tổ chức (học sinh dưới 16 không tự đồng ý được), cờ
  `allow_recording`/`allow_ai`/múi giờ/thời hạn lưu của tổ chức qua `PATCH /organizations/{id}/settings`.
- **Thông báo:** chuông thông báo ở Topbar nhận thông báo in-app khi tạo/hủy buổi học,
  tạo bài tập và công bố điểm (`GET /api/notifications`, đánh dấu đã đọc).
- **Quản trị tổ chức (org-ADMIN):** mục Quản trị tổ chức trong Sidebar cho org-ADMIN ACTIVE —
  thành viên, khóa học, cài đặt tổ chức (múi giờ/cờ ghi hình/AI/thời hạn lưu), danh sách Consent
  của tổ chức kèm ghi hộ/thu hồi, và nhật ký kiểm toán lọc theo tổ chức. Admin toàn hệ thống
  dùng cùng trang với phạm vi mọi tổ chức của mình.

## Kiểm tra chất lượng

```bash
# Backend
cd backend
./mvnw test          # 5 test class luồng nghiệp vụ (12 test)

# Frontend
npm run build        # tsc + vite build
npm run lint         # oxlint
```

## Phạm vi hiện tại

Các bảng lõi MVP của SRS v1.2 đã có mặt: `ORGANIZATIONS`, `USERS`, `ORG_MEMBERS`,
`CONSENTS`, `COURSES`, `CLASSES`, `ENROLLMENTS`, `SESSIONS`, `ATTENDANCES`, `RECORDINGS` chưa có
(ghi hình hiện chỉ là cờ trên buổi học), `CHAT_MESSAGES`, `POLLS`/`POLL_RESPONSES`,
`MATERIALS`, `ASSIGNMENTS`, `SUBMISSIONS`, `NOTIFICATIONS`, `AUDIT_LOGS`; cộng các bảng kỹ
thuật `REFRESH_TOKENS`, `PASSWORD_RESET_TOKENS`, `CONVERSATIONS`, `TASKS`, `POLL_OPTIONS`.

Đã có: phân quyền theo vai trò và theo tổ chức, quản lý tổ chức/khóa học (kèm cài đặt
timezone/cờ ghi hình/AI/thời hạn lưu), lớp và ghi danh, buổi học + điểm danh thủ công/tự
động, đồng thuận ghi hình theo tổ chức và người giám hộ (BR-10), bài tập/nộp/chấm/công bố
điểm, kho tài liệu (metadata), việc cần làm, hội thoại, khảo sát, thông báo in-app,
nhật ký kiểm toán.

Chưa triển khai (theo lộ trình Giai đoạn 2–4 của SRS): thi trực tuyến
(QUESTIONS/EXAMS/EXAM_ATTEMPTS/EXAM_ANSWERS), gói dịch vụ/thanh toán
(PLANS/SUBSCRIPTIONS/PAYMENTS), bảng trắng backend/EDB, ghi hình thật lên S3 và job xóa
hết hạn, gửi email thật cho thông báo, liên kết phụ huynh–học sinh (PARENT_LINKS),
WebRTC SFU và bảng trắng realtime, WebSocket cho chat/poll (hiện dùng polling),
Flyway migration có phiên bản.

## Cấu trúc

```
Edu_Room/
├── src/                 # React app: api/client.ts, pages, components, styles
├── backend/             # Spring Boot API (xem backend/README.md)
├── public/
└── package.json
```

## Ghi chú

- Không còn tự đăng nhập tài khoản demo; người dùng phải đăng nhập qua trang xác thực.
  Access token và refresh token lưu trong `localStorage`; khi access token hết hạn, client
  tự refresh một lần rồi thử lại request.
- Một số hành động như tạo bài tập, đồng bộ lịch, gọi video, tải tệp đang hiển thị toast —
  là các điểm nối tiếp theo, không phải chức năng đã hoàn thiện.
- Giao diện tham khảo pattern/UX của ClassIn, không sử dụng logo, ảnh hay tài sản thương
  hiệu của ClassIn.
