# Thiết kế đợt P0: Pháp lý (tuổi + Consent + cờ tổ chức) và Thông báo in-app

- Ngày: 10/12/2026
- Trạng thái: Đã duyệt phạm vi (người dùng chọn "P0 pháp lý + thông báo", duyệt thiết kế này trước khi sửa code)
- Căn cứ: SRS v1.2 (`Hoàng Văn Chung/SRS_EduRoom_HoanChinh_v1.2.docx`, Phụ lục B bảng 01/02/04/08/09/14; FR-ORG-10/11/12, FR-ACA-11, BR-10, NFR-SEC-05/08) đối chiếu code `Edu_Room/` (README gốc ghi bám SRS v1.1, 12 bảng, tại `Edu_Room/README.md:3-5`)

## Mục đích và vì sao

SRS v1.2 được sửa chủ yếu vì khung pháp lý mới (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Nghị định 356/2025/NĐ-CP, Nghị định 330/2026/NĐ-CP). Code hiện tại (đã kiểm chứng bằng đọc toàn bộ + chạy test) còn thiếu đúng phần pháp lý đó: `User` không có ngày sinh (`backend/src/main/java/com/eduroom/backend/domain/User.java:19-33`), `Consent` chỉ có user/session/purpose/granted (`domain/Consent.java:22-37`), `Organization` thiếu timezone và các cờ ghi hình/AI (`domain/Organization.java:29-37`), và không có thông báo (`NOTIFICATIONS` chưa tồn tại). Đợt này đóng 4 khoảng đó để dự án khớp SRS v1.2 ở phần bắt buộc trước khi có học sinh thật, mà không phá luồng đăng nhập/phòng học hiện tại.

## Mục tiêu của đợt

1. **Tuổi học sinh (FR-ORG-12):** thêm `date_of_birth`, tính nhóm tuổi, cổng đồng thuận người giám hộ cho trẻ em.
2. **Consent theo tổ chức + người giám hộ (FR-ORG-10, BR-10):** gắn `org_id`, người giám hộ, đồng thuận của trẻ, minh chứng, trạng thái; cổng ghi hình dùng cả cờ tổ chức lẫn Consent hợp lệ.
3. **Cờ tổ chức (FR-ORG-11):** timezone, allow_recording, allow_ai, thời hạn lưu ghi hình; org-ADMIN sửa được qua API.
4. **Thông báo in-app (FR-ACA-11):** bảng + API thông báo và gắn vào sự kiện tạo/hủy buổi học, tạo bài tập, công bố điểm; frontend chuông thông báo dùng dữ liệu thật.

## Các cách làm đã cân nhắc

- **Đã chọn — tiến hóa tại chỗ:** thêm cột nullable, validate ở tầng service, giữ tương thích ngược với DTO/frontend/test hiện tại. Rủi ro thấp, làm xong trọn vẹn trong một đợt.
- Loại — làm lại toàn bộ mô hình (bỏ `USERS.role`, Consent thành bảng lịch sử chỉ-ghi-thêm): đúng chuẩn dài hạn nhưng phá JWT, frontend và test hàng loạt; chuyển đợt P1.
- Loại — chỉ thêm cột không validate: đạt hình thức, không đạt pháp lý (BR-10 vẫn lọt).

## Thiết kế chi tiết

### 1. Ngày sinh và nhóm tuổi

- `User` thêm `dateOfBirth` (`LocalDate`, cột `date_of_birth`, nullable ở DB để user cũ/seed không vỡ). Getter/setter viết tay như phong cách hiện tại (dự án không dùng Lombok/MapStruct), thêm constructor tương thích cho seed/test.
- `UserDto` thêm `dateOfBirth` (ISO string hoặc null). `AuthUser` ở frontend thêm trường tương ứng (optional).
- Đăng ký: `RegisterRequest` thêm `dateOfBirth`. STUDENT đăng ký tự do **bắt buộc** có ngày sinh hợp lệ (quá khứ) — thiếu/sai ngày tương lai trả 400. TEACHER tùy chọn. Thành viên do org-ADMIN mời (`OrganizationService.addMember`) được để trống, bổ sung sau. Đây là giả định mặc định chờ pháp chế chốt (OM-01 trong SRS Mục 9.2).
- Helper tính tuổi theo `LocalDate.now()` tại thời điểm kiểm tra Consent (không lưu snapshot tuổi).
- **Ngưỡng tuổi (giả định mặc định, chờ pháp chế chốt OM-01):** theo Điều 24 Luật 91/2025 — trẻ em **dưới 16** cần đồng ý của cha mẹ/người giám hộ; từ **đủ 7 đến dưới 16** cần thêm đồng thuận của chính trẻ. Từ đủ 16 tự đồng ý được. Ngưỡng 16 là mốc vận hành cho đợt này.

### 2. Consent người giám hộ

- `Consent` thêm: `organization` (ManyToOne, nullable), `givenBy` enum `SELF | GUARDIAN`, `guardianName`, `guardianRelation`, `guardianContact`, `guardianUser` (ManyToOne nullable), `childAssent` boolean, `evidenceFileKey` (nullable, chỉ metadata ở MVP), `policyVersion` (mặc định `1.0`), `status` enum `VALID | WITHDRAWN`.
- Giữ nguyên `granted` và đồng bộ với `status` (`granted = true` ⇔ `VALID`) để query BR-10 và frontend cũ không vỡ. Giữ unique `(user_id, session_id, purpose)` như hiện tại.
- `CreateConsentCommand` mở rộng: `givenBy, guardianName, guardianRelation, guardianContact, guardianUserId, childAssent, evidenceFileKey, policyVersion`. `ConsentDto` thêm các trường trên nhưng giữ `id/userId/sessionId/purpose/granted/decidedAt` như cũ.
- Nghiệp vụ khi tạo/cập nhật Consent (`granted=true`):
  - Chủ thể **dưới 16**: bắt buộc `givenBy=GUARDIAN` kèm `guardianName` + `guardianContact` (hoặc `guardianUserId`); nếu **7–<16** bắt buộc thêm `childAssent=true`. Thiếu → 400 `GUARDIAN_CONSENT_REQUIRED` kèm thông báo tiếng Việt rõ ràng.
  - Chủ thể **từ đủ 16**: `givenBy=SELF` (mặc định nếu không gửi).
  - Thu hồi (`granted=false`): không yêu cầu thông tin giám hộ; đặt `status=WITHDRAWN`.
  - Xác định tổ chức: có `sessionId` → tổ chức của lớp thuộc buổi học; không có session → tổ chức ACTIVE đầu tiên của người dùng (nếu có).
  - `purpose=AI_SUMMARY` khi tổ chức tắt `allow_ai` → 400 `AI_DISABLED_BY_ORG`.
- Cổng ghi hình buổi học (`SessionService.requireRecordingConsents`): trước tiên chặn nếu tổ chức của lớp có `allow_recording=false` (400 `RECORDING_DISABLED_BY_ORG`), sau đó kiểm tra Consent VALID như hiện tại. Lớp chưa gắn tổ chức (dữ liệu cũ) bỏ qua bước cờ tổ chức.

### 3. Cờ tổ chức

- `Organization` thêm: `timezone` (mặc định `Asia/Ho_Chi_Minh`), `allowRecording` (mặc định `true`), `allowAi` (mặc định `true`), `recordingRetentionDays` (mặc định 365). Mặc định bật giữ nguyên hành vi MVP hiện tại.
- `OrgDto` thêm 4 trường. Tạo tổ chức (API và tự động khi đăng ký giáo viên) dùng các mặc định trên.
- API mới `PATCH /api/organizations/{id}/settings`: chỉ org-ADMIN (kiểm tra `OrganizationService.requireOrgAdmin` như các thao tác quản trị khác); validate timezone bằng `ZoneId.of(...)`, `recordingRetentionDays` trong 1..3650.

### 4. Thông báo in-app

- Entity mới `Notification` (bảng `notifications`, kế thừa `BaseEntity`): `organization` (nullable), `recipient` (User, bắt buộc), `type` (chuỗi: `SESSION_CREATED`, `SESSION_CANCELLED`, `ASSIGNMENT_CREATED`, `GRADES_PUBLISHED`), `title`, `body`, `entityType`, `entityId`, `channel` (mặc định `IN_APP`), `readAt` (null = chưa đọc).
- `NotificationService`: `notify(...)` (bỏ qua khi người nhận trùng người thao tác), `notifyMany` (khử trùng người nhận), `mine(me, unreadOnly)`, `unreadCount(me)`, `markRead(me, id)` (chỉ chủ sở hữu; không phải của mình → 404), `markAllRead(me)`. Ghi audit như các service khác nếu phù hợp quy ước hiện tại.
- Controller `/api/notifications`: `GET` (của tôi, mới nhất trước, tối đa 100), `GET /unread-count`, `PATCH /{id}/read`, `PATCH /read-all`.
- Điểm gắn thông báo (người nhận = học sinh đã ghi danh của lớp, không gửi cho chính người thao tác): `SessionService.create` → `SESSION_CREATED`; `SessionService.cancel` → `SESSION_CANCELLED`; `AssignmentService.create` → `ASSIGNMENT_CREATED`; `AssignmentService.publishGrades(true)` → `GRADES_PUBLISHED`. Tổ chức lấy từ lớp.
- Frontend tối thiểu: types + hàm client cho thông báo; chuông ở Topbar hiển thị số chưa đọc từ API thật, mở danh sách và đánh dấu đã đọc (giữ nguyên hành vi chuông tin nhắn hiện tại nếu đang gắn vào unread messages — builder kiểm tra `Topbar.tsx` trước khi đổi).

### 5. Dữ liệu cũ, seed và migration

- DB dev (H2 file) dùng `ddl-auto: update` + `db/dev-migration.sql` chạy idempotent trước Hibernate. Thêm các `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` cho `users.date_of_birth`, 4 cột mới của `organizations` (kèm DEFAULT cho hàng cũ), các cột mới của `consents`. Bảng `notifications` do Hibernate tự tạo. Phải kiểm tra khởi động với file DB dev hiện có `backend/data/eduroom.mv.db` để hàng cũ không vỡ (đặc biệt cột boolean mặc định).
- `DataInitializer`: seed học sinh thêm `dateOfBirth` (cố định, ví dụ năm 2009 để tuổi 17 ở 2026 — trên 16 nên đồng thuận SELF hợp lệ cho dữ liệu mẫu BR-10 hiện có); seed Consent ghi hình gắn thêm `organization`, `givenBy=SELF`, `status=VALID` cho khớp mô hình mới.
- Test DB dùng `create-drop` nên không cần migration cho test.

## Kiểm thử

- Thêm test class luồng mới (MockMvc như 4 test hiện có), bao phủ tối thiểu:
  1. Đăng ký STUDENT thiếu ngày sinh/sai ngày tương lai → 400; có ngày sinh hợp lệ → 201.
  2. Consent: học sinh <16 tự đồng ý → 400 `GUARDIAN_CONSENT_REQUIRED`; đủ giám hộ + `childAssent` → 201 VALID; thu hồi → WITHDRAWN và cổng ghi hình chặn lại ngay.
  3. Tổ chức tắt `allow_recording` (PATCH settings bằng org-ADMIN) → bắt đầu buổi ghi hình bị chặn; giáo viên thường (không phải org-ADMIN) PATCH settings → 403.
  4. Thông báo: tạo buổi/tạo bài/công bố điểm sinh thông báo cho học sinh đã ghi danh; học sinh xem số chưa đọc, đánh dấu đã đọc; người khác không đánh dấu được thông báo của người khác.
- Cập nhật các test cũ có đăng ký STUDENT (thêm ngày sinh).
- Chạy toàn bộ: `mvnw test` (backend), `npm run lint`, `npx tsc -b` (và `npm run build` nếu kịp). Tất cả phải xanh trước khi báo xong.
- Cập nhật `Edu_Room/README.md` và `backend/README.md` các đoạn lệch bản (SRS v1.1/12 bảng/số lượng test) trong phạm vi đợt này.

## Ngoài phạm vi đợt này

Thi trực tuyến (`QUESTIONS/EXAMS/EXAM_*`, FR-LMS-05..09); gói dịch vụ (`PLANS/SUBSCRIPTIONS`, FR-BIL-01..03); `SUBJECTS` (FR-ACA-01); bảng trắng backend/EDB (FR-BOARD-01..03); `RECORDINGS` + S3 + job xóa hết hạn (FR-LIVE-07, NFR-SEC-08 — đợt này mới có cờ retention); gửi email thật cho thông báo (chưa có SMTP; kênh đợt này là IN_APP); `PARENT_LINKS` và phụ huynh tự xác nhận (GĐ2 — đợt này admin/học sinh ghi nhận thông tin giám hộ dạng text); bỏ `USERS.role` toàn cục chuyển hẳn sang `ORG_MEMBERS.role` (P1); WebSocket thay polling; audit log theo org/append-only (P1).

## Quyết định mở để lại cho builder tự xử lý

- Icon/màu và vị trí chính xác của panel thông báo ở Topbar (theo pattern UI hiện có).
- Đặt tên hằng số `type` của thông báo và nội dung title/body tiếng Việt.
- Có thêm UI sửa settings tổ chức ở AdminPage hay chỉ API + types đợt này (ưu tiên API đúng; UI AdminPage chỉ làm nếu gọn).

## Quyết định bổ sung sau builder-check (10/12/2026)

Rà soát độc lập bản thiết kế này đối chiếu code thật nêu 6 điểm chưa rõ. Cả 6 được chốt như sau (đều là quyết định của người viết thiết kế, nằm trong phạm vi đã duyệt):

1. **Ngày sinh null:** coi như chưa rõ tuổi. `subjectUserId` là STUDENT mà `dateOfBirth=null` thì đồng ý ghi hình vẫn đi đường giám hộ (như nhóm <16) — không cho SELF bypass. Thêm `PATCH /api/auth/me` để người dùng tự bổ sung `dateOfBirth` cho chính mình, tránh kẹt vĩnh viễn.
2. **Consent toàn cục:** bản ghi `sessionId=null` ở trạng thái VALID (cùng mục đích) tính là đạt cho cổng ghi hình từng buổi, trừ khi đã tồn tại bản ghi theo đúng buổi học đó với trạng thái WITHDRAWN — bản theo buổi luôn thắng bản toàn cục khi hai bên trái nhau.
3. **Ghi hộ:** `CreateConsentCommand` có `subjectUserId` tùy chọn (mặc định là người gọi). Ghi hộ chỉ cho phép org-ADMIN của tổ chức thuộc chủ thể; audit log ghi rõ actor và subject khác nhau. `guardianUserId` chỉ cần là người dùng tồn tại, chưa yêu cầu vai trò PARENT (PARENT_LINKS là GĐ2).
4. **Frontend ngày sinh/giám hộ:** thêm ô ngày sinh vào form đăng ký (bắt buộc về nghiệp vụ với STUDENT). Không làm form giám hộ ở các toggle trong phòng học/tài khoản đợt này: học sinh <16 nhận lỗi `GUARDIAN_CONSENT_REQUIRED` kèm thông báo tiếng Việt; org-ADMIN ghi hộ qua API (đúng mô hình MVP của SRS).
5. **Chuông Topbar:** giữ nguyên chuông tin nhắn hiện tại (mở trang messages); thêm chuông thông báo riêng ngay cạnh, badge số chưa đọc lấy từ API, mở panel danh sách thông báo.
6. **Backfill dữ liệu cũ:** `dev-migration.sql` bổ sung `UPDATE consents SET status = CASE WHEN granted THEN 'VALID' ELSE 'WITHDRAWN' END, given_by='SELF', child_assent=false, policy_version='1.0' WHERE status IS NULL`; `org_id` của bản ghi cũ để null, DTO suy `status` từ `granted` khi null để tương thích.
