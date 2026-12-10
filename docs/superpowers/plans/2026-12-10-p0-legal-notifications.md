# P0 Pháp lý + Thông báo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa `Edu_Room/` khớp SRS v1.2 ở nhóm P0 pháp lý + thông báo: ngày sinh/nhóm tuổi, Consent người giám hộ theo tổ chức, cờ ghi hình/AI của tổ chức, và thông báo in-app thật.

**Architecture:** Tiến hóa tại chỗ trên Spring Boot hiện có — thêm cột nullable + validate ở tầng service, giữ DTO/frontend cũ tương thích ngược. Backend theo pattern sẵn có của dự án: entity JPA kế thừa `BaseEntity` với getter/setter viết tay (không Lombok/MapStruct), DTO là `record` lồng trong service, constructor injection, lỗi chuẩn hóa qua `ApiException`/`GlobalExceptionHandler`, test MockMvc trên H2 in-memory. Frontend thêm trường form + chuông thông báo ở Topbar, không đổi kiến trúc state-routing.

**Tech Stack:** Java 21, Spring Boot 4.2.0 (`backend/pom.xml:10`), Spring Security/JWT tự cài, Spring Data JPA, H2 (dev/test) + PostgreSQL (prod); React 19 + TypeScript + Vite, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-10-p0-legal-notifications-design.md`

## Global Constraints

- Ngưỡng tuổi vận hành (giả định mặc định chờ pháp chế chốt OM-01): dưới 16 cần đồng ý người giám hộ; đủ 7 đến dưới 16 cần thêm `childAssent`; từ đủ 16 tự đồng ý.
- `dateOfBirth` null = chưa rõ tuổi: chủ thể STUDENT null vẫn phải đi đường giám hộ khi đồng ý (không bypass).
- Mặc định tổ chức: `timezone=Asia/Ho_Chi_Minh`, `allowRecording=true`, `allowAi=true`, `recordingRetentionDays=365`; retention hợp lệ 1..3650; timezone phải là `ZoneId` hợp lệ.
- Giữ `granted` đồng bộ `status` (`granted=true` ⇔ `VALID`); giữ unique `(user_id, session_id, purpose)` trên `consents`.
- Giữ `USERS.role` toàn cục đợt này (bỏ hẳn là P1); quyền theo tổ chức vẫn qua `ORG_MEMBERS.role`.
- Consent toàn cục (`sessionId=null`, VALID) tính đạt cho cổng ghi hình từng buổi, trừ khi có bản ghi theo đúng buổi đó ở WITHDRAWN (bản theo buổi thắng).
- Ghi hộ Consent chỉ org-ADMIN của tổ chức chủ thể; `guardianUserId` chỉ cần tồn tại.
- Email/SMTP thật, thi trực tuyến, gói dịch vụ, SUBJECTS, bảng trắng backend, RECORDINGS/S3, PARENT_LINKS, WebSocket: **ngoài phạm vi** — không làm trong plan này.
- Code theo phong cách dự án: identifier tiếng Anh, comment tiếng Việt, không thêm Lombok/MapStruct, DTO là record, validation bằng jakarta.validation + message tiếng Việt.

## Review Focus

- Học sinh được mời (admin tạo, `dateOfBirth=null`) không đồng thuận SELF được, nhưng tự bổ sung ngày sinh qua `PATCH /auth/me` rồi đồng thuận bình thường — Task 1 và Task 3 phải có test cho cả hai phía.
- Consent toàn cục VALID nhưng consent theo buổi đã WITHDRAWN → cổng ghi hình vẫn chặn; và ngược lại global VALID + chưa có bản theo buổi → mở cổng — Task 3 test ma trận này.
- DB dev file hiện có (`backend/data/eduroom.mv.db`) khởi động được sau khi thêm cột/cờ với hàng cũ, Consent cũ backfill status đúng `granted` — Task 6 kiểm tra khởi động thật.
- Thông báo không gửi cho chính người thao tác, không trùng khi danh sách người nhận có học sinh lặp, và người khác không đánh dấu đọc được thông báo không thuộc mình (404) — Task 4 test.
- Ghi hộ Consent bởi người không phải org-ADMIN của chủ thể bị từ chối (403), kể cả giáo viên của lớp khác tổ chức; `guardianUserId` không tồn tại bị từ chối (400) — Task 3 test.

---

### Task 1: Ngày sinh người dùng + đăng ký theo tuổi + PATCH /auth/me

**Files:**
- Modify: `backend/src/main/java/com/eduroom/backend/domain/User.java` (thêm `dateOfBirth`)
- Modify: `backend/src/main/java/com/eduroom/backend/service/AuthService.java` (`UserDto`, `register(...)`, `toDto`, thêm `updateMyDateOfBirth`)
- Modify: `backend/src/main/java/com/eduroom/backend/web/AuthController.java` (`RegisterRequest` thêm `dateOfBirth`, thêm `PATCH /me`)
- Modify: `backend/src/main/java/com/eduroom/backend/config/DataInitializer.java` (seed `dateOfBirth` cho user mẫu)
- Test: `backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java` (tạo mới, các test khác thêm vào các task sau)
- Test (sửa payload cũ): `backend/src/test/java/com/eduroom/backend/AuthAndClassFlowTest.java`, `BusinessRulesFlowTest.java`, `SecurityAndReportFlowTest.java` — mọi chỗ đăng ký/mời STUDENT qua API

**Interfaces:**
- Consumes: `UserRepository`, `OrganizationService.createPersonalOrganization/createForUser` như hiện tại.
- Produces:
  - `User.getDateOfBirth(): LocalDate`, `User.setDateOfBirth(LocalDate)`
  - `User.ageYearsAt(LocalDate onDate): Integer` (null khi chưa có ngày sinh), `User.isUnder16(): boolean` (false khi null — phần "null coi như <16" áp ở ConsentService theo role, không áp trong helper này)
  - `AuthService.register(String email, String rawPassword, String fullName, String accountRole, String organizationName, LocalDate dateOfBirth)`
  - `AuthService.UserDto(Long id, String email, String fullName, String role, boolean enabled, String dateOfBirth)`
  - `AuthService.updateMyDateOfBirth(long userId, LocalDate dateOfBirth): UserDto`
  - `AuthController.RegisterRequest(..., String role, String organizationName, @Past LocalDate dateOfBirth)`
  - `PATCH /api/auth/me` body `{"dateOfBirth":"2009-01-01"}`

- [ ] **Step 1: Write the failing tests**

Trong `P0LegalFlowTest` (theo khuôn `@SpringBootTest + @AutoConfigureMockMvc + @ActiveProfiles("test")` của `AuthAndClassFlowTest`), viết 3 test:
- `registerStudent_withoutDateOfBirth_rejected`: `POST /api/auth/register` role STUDENT không `dateOfBirth` → 400 code `DATE_OF_BIRTH_REQUIRED`.
- `registerStudent_withFutureDateOfBirth_rejected`: STUDENT với `dateOfBirth` là ngày mai → 400.
- `registerStudent_withPastDateOfBirth_thenPatchSupplement`: STUDENT với ngày sinh quá khứ → 201 và `user.dateOfBirth` khớp; TEACHER không ngày sinh → 201; học sinh đã đăng nhập `PATCH /api/auth/me` đổi ngày sinh → 200 và `GET /api/auth/me` phản ánh.

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: FAIL (đăng ký STUDENT không ngày sinh vẫn 201 / thiếu endpoint PATCH).

- [ ] **Step 3: Implement ngày sinh**

- `User`: thêm field `@Column(name="date_of_birth") LocalDate dateOfBirth` + getter/setter + 2 helper (`ageYearsAt`, `isUnder16`) dùng `java.time.Period.between(dob, onDate).getYears()`.
- `AuthController.RegisterRequest`: thêm `@Past(message="Ngày sinh phải ở quá khứ") LocalDate dateOfBirth` (import `jakarta.validation.constraints.Past`, `java.time.LocalDate`).
- `AuthService.register`: thêm tham số `LocalDate dateOfBirth`; sau `parseRegistrationRole`, nếu role STUDENT mà `dateOfBirth==null` → `ApiException.badRequest("DATE_OF_BIRTH_REQUIRED", "Học sinh cần khai báo ngày sinh để xác định nhóm tuổi")`; gán `user.setDateOfBirth(dateOfBirth)` trước khi save. (`@Past` ở controller chặn ngày tương lai cho cả hai role.)
- `UserDto` thêm `dateOfBirth` (`.toString()` hoặc null); sửa mọi nơi tạo `UserDto`/`new User(...)` bị ảnh hưởng chữ ký (giữ constructor `User(email,passwordHash,fullName,role)` hiện tại, chỉ thêm setter — seed/test không vỡ biên dịch).
- Thêm `updateMyDateOfBirth`: load user chưa xoá, `setDateOfBirth`, save, audit `DATE_OF_BIRTH_UPDATED`, trả `toDto`. Controller: `@PatchMapping("/me")` với record `UpdateMeRequest(@NotNull @Past LocalDate dateOfBirth)` dùng `CurrentUser.requireId()`.
- `DataInitializer`: khi tạo user mẫu qua helper `newUser(...)` (dòng ~355), gán ngày sinh cố định: học sinh `2009-06-15`, giáo viên `1990-01-15`, admin `1985-01-15`, phụ huynh `1980-01-15` (phân biệt theo role trong helper).
- Sửa các test cũ đăng ký STUDENT qua API: thêm `"dateOfBirth":"2009-01-01"` vào JSON register.

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest,AuthAndClassFlowTest`
Expected: PASS toàn bộ; đặc biệt các test cũ không regression.

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/domain/User.java backend/src/main/java/com/eduroom/backend/service/AuthService.java backend/src/main/java/com/eduroom/backend/web/AuthController.java backend/src/main/java/com/eduroom/backend/config/DataInitializer.java backend/src/test
git commit -m "feat: add date of birth and age verification on registration"
```

### Task 2: Cờ tổ chức (timezone, allowRecording, allowAi, retention) + PATCH settings

**Files:**
- Modify: `backend/src/main/java/com/eduroom/backend/domain/Organization.java`
- Modify: `backend/src/main/java/com/eduroom/backend/service/OrganizationService.java` (`OrgDto`, 3 đường tạo tổ chức áp mặc định, thêm `updateSettings`)
- Modify: `backend/src/main/java/com/eduroom/backend/web/OrganizationController.java` (thêm `PATCH /{id}/settings`)
- Test: thêm test vào `P0LegalFlowTest`

**Interfaces:**
- Consumes: `OrganizationService.requireOrgAdmin(Organization, AppUserPrincipal)` hiện có; `OrgDto` từ Task 1 không đổi.
- Produces:
  - Field + getter/setter: `String timezone` (khởi tạo `Asia/Ho_Chi_Minh`), `boolean allowRecording = true`, `boolean allowAi = true`, `int recordingRetentionDays = 365`
  - `OrgDto(Long id, String name, String slug, String type, String description, long memberCount, long classCount, String myRole, boolean enabled, String timezone, boolean allowRecording, boolean allowAi, int recordingRetentionDays)`
  - `OrganizationService.UpdateOrgSettingsCommand(String timezone, Boolean allowRecording, Boolean allowAi, Integer recordingRetentionDays)`
  - `OrganizationService.updateSettings(long orgId, AppUserPrincipal me, UpdateOrgSettingsCommand command): OrgDto`
  - `PATCH /api/organizations/{id}/settings` body gồm cả 4 trường (trường null = giữ nguyên)

- [ ] **Step 1: Write the failing tests**

Thêm vào `P0LegalFlowTest` (dùng giáo viên seed tự có tổ chức cá nhân làm org-ADMIN):
- `orgSettings_defaultsOnNewOrganization`: tổ chức của giáo viên mới đăng ký trả `timezone=Asia/Ho_Chi_Minh`, `allowRecording=true`, `allowAi=true`, `recordingRetentionDays=365`.
- `orgSettings_orgAdminCanUpdate_teacherCannot`: org-ADMIN `PATCH .../settings {"allowRecording":false,"recordingRetentionDays":180}` → 200 và GET tổ chức phản ánh; thành viên không phải org-ADMIN (học sinh thuộc tổ chức) PATCH → 403.
- `orgSettings_invalidTimezoneAndRetention_rejected`: timezone `Nowhere/Xyz` → 400; retention `0` hoặc `9999` → 400.

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: FAIL (thiếu trường trong OrgDto / chưa có endpoint).

- [ ] **Step 3: Implement cờ tổ chức**

- `Organization`: thêm 4 field với initializer mặc định như Interfaces; cột `timezone` length 50 not-null, `allow_recording`/`allow_ai` not-null, `recording_retention_days` not-null.
- `OrganizationService.toDto`: bổ sung 4 trường từ entity (chịu giá trị null ở hàng cũ bằng fallback mặc định nếu entity trả null/0: timezone null → `Asia/Ho_Chi_Minh`, retention ≤0 → 365).
- `updateSettings`: `loadOrg` + `requireOrgAdmin`; áp dụng từng trường non-null; validate `ZoneId.of(timezone)` (lỗi → `ApiException.badRequest("INVALID_TIMEZONE", ...)`), retention 1..3650 (`INVALID_RETENTION_DAYS`); save; audit `ORG_SETTINGS_UPDATED`; trả `toDto`.
- `OrganizationController`: thêm `@PatchMapping("/{id}/settings")` + record `UpdateOrgSettingsRequest` (không constraint cứng, validate ở service như các command khác của dự án).

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: PASS (cả test Task 1).

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/domain/Organization.java backend/src/main/java/com/eduroom/backend/service/OrganizationService.java backend/src/main/java/com/eduroom/backend/web/OrganizationController.java backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java
git commit -m "feat: add organization timezone, recording/AI flags and retention settings"
```

### Task 3: Consent người giám hộ + cổng ghi hình theo tổ chức

**Files:**
- Modify: `backend/src/main/java/com/eduroom/backend/domain/Consent.java`
- Modify: `backend/src/main/java/com/eduroom/backend/repository/ConsentRepository.java`
- Modify: `backend/src/main/java/com/eduroom/backend/service/ConsentService.java`
- Modify: `backend/src/main/java/com/eduroom/backend/service/SessionService.java` (`requireRecordingConsents`, dòng ~368)
- Modify: `backend/src/main/java/com/eduroom/backend/web/ConsentController.java`
- Modify: `backend/src/main/resources/db/dev-migration.sql` (cột mới + backfill consent cũ)
- Modify: `backend/src/main/java/com/eduroom/backend/config/DataInitializer.java` (seed consent gắn org/status/givenBy)
- Test: thêm test vào `P0LegalFlowTest`; rà soát `BusinessRulesFlowTest` (BR-10) và `SessionAndPollFlowTest` (seed consent) để không regression

**Interfaces:**
- Consumes: `User.ageYearsAt/isUnder16` (Task 1), cờ tổ chức (Task 2), `ClassService.loadUser`, `ClassEnrollmentRepository`, `OrganizationService` membership/requireOrgAdmin để kiểm ghi hộ.
- Produces:
  - `Consent` enums: `GivenBy { SELF, GUARDIAN }`, `ConsentStatus { VALID, WITHDRAWN }`; field: `organization`, `givenBy` (mặc định SELF), `guardianName/Relation/Contact`, `guardianUser`, `childAssent`, `evidenceFileKey`, `policyVersion` (mặc định `1.0`), `status` (mặc định WITHDRAWN cho bản mới tạo rỗng)
  - `ConsentService.CreateConsentCommand(Long sessionId, String purpose, Boolean granted, Long subjectUserId, String givenBy, String guardianName, String guardianRelation, String guardianContact, Long guardianUserId, Boolean childAssent, String evidenceFileKey, String policyVersion, Long organizationId)`
  - `ConsentService.ConsentDto(Long id, Long userId, Long sessionId, String purpose, boolean granted, String decidedAt, Long organizationId, String status, String givenBy, String guardianName, String guardianRelation, String guardianContact, Long guardianUserId, boolean childAssent, String evidenceFileKey, String policyVersion)` — `status` null ở DB cũ thì suy từ `granted`
  - Repository: thêm `existsByUserIdAndPurposeAndGrantedTrueAndSessionIsNull(Long userId, String purpose)`, `findFirstByUserIdAndOrganizationIdAndPurposeAndSessionIsNullOrderByDecidedAtDesc(...)` nếu cần cho upsert theo org; giữ các hàm cũ
  - Controller: `CreateConsentRequest` giữ `sessionId/purpose/granted`, thêm các trường còn lại của command; handler gắn `@Valid`

- [ ] **Step 1: Write the failing tests**

Thêm vào `P0LegalFlowTest`, tạo tổ chức + lớp + học sinh <16 (đăng ký STUDENT `dateOfBirth=2016-01-01`, mời vào tổ chức, ghi danh) và học sinh ≥16 (`2008-01-01`):
- `consent_under16SelfConsent_rejected_guardianConsentAccepted`: học sinh <16 tự `POST /api/consents {"purpose":"RECORDING","granted":true}` → 400 `GUARDIAN_CONSENT_REQUIRED`; gửi kèm `givenBy=GUARDIAN, guardianName, guardianContact, childAssent=true` → 201, `status=VALID`; thiếu `childAssent` (đủ 7–<16) → 400.
- `consent_over16SelfConsent_accepted`: học sinh ≥16 SELF → 201 VALID.
- `consent_onBehalfOnlyOrgAdmin`: giáo viên không phải org-ADMIN ghi hộ (`subjectUserId` = học sinh <16, đủ thông tin giám hộ) → 403; org-ADMIN ghi hộ → 201 và audit/details phản ánh actor≠subject (chỉ cần assert 201 + `userId` là subject).
- `recordingGate_globalConsentCounts_sessionWithdrawnOverrides`: học sinh có consent toàn cục VALID; giáo viên bắt đầu buổi với `recording=true` → thành công; học sinh thu hồi consent **theo buổi** (`sessionId` cụ thể, granted=false) → bắt đầu buổi ghi hình khác bị chặn lại 400 `CONSENT_REQUIRED`.
- `recordingGate_orgDisallowsRecording_blocked`: org-ADMIN tắt `allow_recording` (Task 2) → giáo viên bắt đầu buổi ghi hình → 400 `RECORDING_DISABLED_BY_ORG` dù mọi học sinh đã đồng thuận.
- `consent_guardianUserNotFound_rejected`: gửi `guardianUserId` không tồn tại → 400.

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest,BusinessRulesFlowTest,SessionAndPollFlowTest`
Expected: FAIL các test Consent mới (chưa có validate giám hộ / chưa có cổng cờ tổ chức).

- [ ] **Step 3: Implement Consent mới**

- `Consent` entity: thêm field/enum/getter-setter; `status` và `givenBy` `@Enumerated(STRING)` length 20.
- `ConsentRepository`: thêm 2 hàm ở Interfaces.
- `ConsentService.create`: 
  1. Xác định subject: `subjectUserId` null → chính caller; khác caller → caller phải là org-ADMIN của tổ chức chủ thể (lấy tổ chức từ session nếu có, ngược lại `organizationId` trong command bắt buộc; kiểm bằng `OrganizationService` — nếu service chưa có hàm public phù hợp, thêm `requireOrgAdminById` hoặc tái dùng `membership(orgId, me)` + so role); không đạt → `ApiException.forbidden`.
  2. Xác định `organization`: ưu tiên `organizationId` trong command → tổ chức của lớp thuộc session → tổ chức ACTIVE đầu tiên của subject; có thể null với consent cũ.
  3. `pastParticipant` check như hiện tại khi có session (áp cho subject nếu ghi hộ: subject phải là người tham gia buổi).
  4. Nếu `purpose=AI_SUMMARY` và tổ chức có và `!allowAi` → 400 `AI_DISABLED_BY_ORG`.
  5. Nếu `granted=true`: tính tuổi subject (`ageYearsAt(now)`); cần giám hộ khi tuổi <16 **hoặc** (STUDENT và tuổi null): bắt buộc `givenBy=GUARDIAN` + (`guardianName`+`guardianContact` không blank hoặc `guardianUserId` hợp lệ); tuổi 7–<16 bắt buộc `childAssent=true`; vi phạm → 400 `GUARDIAN_CONSENT_REQUIRED` (thiếu childAssent dùng cùng mã kèm message riêng). `guardianUserId` có gửi mà không tồn tại/chưa xoá → 400 `GUARDIAN_NOT_FOUND`.
  6. Upsert theo (subject, session, purpose) như hiện tại; gán đủ field mới; `status = granted ? VALID : WITHDRAWN`; `policyVersion` mặc định `1.0` khi blank; audit giữ format cũ cộng hậu tố subject khi ghi hộ.
- `SessionService.requireRecordingConsents`: đầu tiên, nếu lớp có tổ chức và `!allowRecording` → 400 `RECORDING_DISABLED_BY_ORG`; với mỗi học sinh: có bản consent theo session ở trạng thái WITHDRAWN (bản mới nhất theo buổi granted=false) → tính là thiếu; ngược lại đạt nếu consent theo buổi VALID **hoặc** consent toàn cục VALID. (`existsByUserIdAndSessionIdAndPurposeAndGrantedTrue` cũ dùng cho nhánh theo buổi; thêm check global + check withdrawn theo buổi bằng `findFirstByUserIdAndSessionIdAndPurposeOrderByDecidedAtDesc`.)
- `ConsentController`: mở rộng request record + map sang command mới; gắn `@Valid` (thêm constraint tối thiểu `@Size` cho các chuỗi).
- `dev-migration.sql`: thêm `ADD COLUMN IF NOT EXISTS` cho các cột mới của `consents`; thêm `UPDATE consents SET status = CASE WHEN granted THEN 'VALID' ELSE 'WITHDRAWN' END, given_by='SELF', child_assent=false, policy_version='1.0' WHERE status IS NULL` (chạy sau ALTER; H2/PostgreSQL đều chấp nhận CASE).
- `DataInitializer`: consent seed (dòng ~487) set thêm `organization=demoOrg`, `givenBy=SELF`, `status=VALID`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest,BusinessRulesFlowTest,SessionAndPollFlowTest`
Expected: PASS tất cả (kể cả BR-10 cũ: thu hồi consent chặn ghi hình).

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/domain/Consent.java backend/src/main/java/com/eduroom/backend/repository/ConsentRepository.java backend/src/main/java/com/eduroom/backend/service/ConsentService.java backend/src/main/java/com/eduroom/backend/service/SessionService.java backend/src/main/java/com/eduroom/backend/web/ConsentController.java backend/src/main/resources/db/dev-migration.sql backend/src/main/java/com/eduroom/backend/config/DataInitializer.java backend/src/test
git commit -m "feat: guardian consent by organization with recording gate"
```

### Task 4: Thông báo in-app (entity + API + gắn sự kiện)

**Files:**
- Create: `backend/src/main/java/com/eduroom/backend/domain/Notification.java`
- Create: `backend/src/main/java/com/eduroom/backend/repository/NotificationRepository.java`
- Create: `backend/src/main/java/com/eduroom/backend/service/NotificationService.java`
- Create: `backend/src/main/java/com/eduroom/backend/web/NotificationController.java`
- Modify: `backend/src/main/java/com/eduroom/backend/service/SessionService.java` (notify ở `create` ~dòng 130 và `cancel` ~dòng 173)
- Modify: `backend/src/main/java/com/eduroom/backend/service/AssignmentService.java` (notify ở `create` và `publishGrades` ~dòng 169)
- Test: thêm test vào `P0LegalFlowTest`

**Interfaces:**
- Consumes: danh sách học sinh đã ghi danh qua `ClassEnrollmentRepository.findBySchoolClassIdOrderByIdAsc` (đã dùng ở `SessionService:369`); constructor các service trên thêm `NotificationService`.
- Produces:
  - `Notification` field: `organization` (ManyToOne nullable), `recipient` (User not-null), `type`, `title`, `body` (TEXT), `entityType`, `entityId`, `channel` (mặc định `IN_APP`), `readAt` (nullable)
  - `NotificationRepository`: `findByRecipientIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long)`, `findByRecipientIdAndReadAtIsNullAndDeletedAtIsNullOrderByCreatedAtDesc(Long)`, `countByRecipientIdAndReadAtIsNullAndDeletedAtIsNull(Long)`, `findByIdAndRecipientIdAndDeletedAtIsNull(Long, Long)`
  - `NotificationService.notify(User recipient, Organization organization, String type, String title, String body, String entityType, Long entityId): Notification` — tự bỏ qua khi recipient null
  - `NotificationService.notifyStudents(AppUserPrincipal actor, Organization organization, List<User> students, String type, String title, String body, String entityType, Long entityId): void` — khử trùng theo userId, bỏ qua actor
  - `NotificationService.NotificationDto(Long id, Long organizationId, String type, String title, String body, String entityType, Long entityId, String channel, boolean read, String createdAt)`
  - `mine(me, unreadOnly): List<NotificationDto>` (tối đa 100), `unreadCount(me): long`, `markRead(me, id): NotificationDto` (không thuộc mình → 404 `ApiException.notFound("Thông báo", id)`), `markAllRead(me): long` (số bản ghi đã đánh dấu)
  - `GET /api/notifications?unreadOnly=false`, `GET /api/notifications/unread-count` trả `{"count": n}`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`

- [ ] **Step 1: Write the failing tests**

Thêm vào `P0LegalFlowTest` (dùng lớp/org của giáo viên seed hoặc tự dựng như các test Task 3):
- `notifications_sessionAndAssignmentEvents_reachStudents`: tạo buổi học → học sinh đã ghi danh có 1 thông báo `SESSION_CREATED` chưa đọc, giáo viên tạo buổi không có thông báo của chính mình; hủy buổi → thêm `SESSION_CANCELLED`; tạo bài tập → `ASSIGNMENT_CREATED`; công bố điểm → `GRADES_PUBLISHED`; `unread-count` khớp tổng.
- `notifications_markReadOnlyOwner`: học sinh A đánh dấu đọc thông báo của mình → 200, `read=true`; học sinh B đánh dấu cùng id → 404; `read-all` → các thông báo còn lại `read=true`, count về 0.

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: FAIL (không có bảng/API notifications).

- [ ] **Step 3: Implement thông báo**

- Tạo 4 file mới theo Interfaces, đúng phong cách service hiện có (record DTO lồng, `@Transactional`, `readOnly` cho query).
- `SessionService.create`: sau khi save + audit, gọi `notifyStudents(me, schoolClass.organization, enrolledStudents, "SESSION_CREATED", "Buổi học mới", title, "Session", id)`; `cancel` tương tự với `SESSION_CANCELLED`.
- `AssignmentService.create`: notify `ASSIGNMENT_CREATED` sau khi lưu bài tập; `publishGrades` chỉ notify `GRADES_PUBLISHED` khi `published=true`.
- Giới hạn list 100 bằng `stream().limit(100)` sau khi lấy theo repository (giữ đơn giản như các list khác của dự án).

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/domain/Notification.java backend/src/main/java/com/eduroom/backend/repository/NotificationRepository.java backend/src/main/java/com/eduroom/backend/service/NotificationService.java backend/src/main/java/com/eduroom/backend/web/NotificationController.java backend/src/main/java/com/eduroom/backend/service/SessionService.java backend/src/main/java/com/eduroom/backend/service/AssignmentService.java backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java
git commit -m "feat: in-app notifications for class events"
```

### Task 5: Frontend — ngày sinh form đăng ký, types/client, chuông thông báo

**Files:**
- Modify: `src/types.ts` (`AuthUser.dateOfBirth`, `OrganizationItem` 4 trường mới, `ConsentItem`/`SubmitConsentInput` trường mới dạng optional, thêm `NotificationItem`)
- Modify: `src/api/client.ts` (`register` input thêm `dateOfBirth`, `submitConsent` truyền các trường mới, thêm 4 hàm notifications, thêm `updateMyDateOfBirth`)
- Modify: `src/pages/AuthPage.tsx` (ô ngày sinh ở chế độ register)
- Modify: `src/components/Topbar.tsx` (chuông thông báo thứ hai cạnh chuông tin nhắn hiện tại + panel danh sách)
- Modify: `src/styles/shell.css` (style panel thông báo, tái dùng token hiện có)
- Modify (chỉ khi cần để lỗi hiển thị): `src/pages/Classroom.tsx` — kiểm tra `handleToggleConsent` (~dòng 827) đã hiện message lỗi từ API chưa; nếu chưa, nối thông báo lỗi hiện có của trang vào.

**Interfaces:**
- Consumes: API của Task 1–4; `UserRole` hiện có.
- Produces:
  - `AuthUser.dateOfBirth: string | null`
  - `OrganizationItem.timezone?: string; allowRecording?: boolean; allowAi?: boolean; recordingRetentionDays?: number`
  - `ConsentItem.organizationId?: number | null; status?: string; givenBy?: string; guardianName?: string | null; guardianRelation?: string | null; guardianContact?: string | null; guardianUserId?: number | null; childAssent?: boolean; evidenceFileKey?: string | null; policyVersion?: string`
  - `NotificationItem { id: number; organizationId: number | null; type: string; title: string; body: string | null; entityType: string | null; entityId: number | null; channel: string; read: boolean; createdAt: string }`
  - `fetchNotifications(unreadOnly?: boolean): Promise<NotificationItem[]>`, `fetchUnreadNotificationCount(): Promise<number>`, `markNotificationRead(id: number): Promise<NotificationItem>`, `markAllNotificationsRead(): Promise<number>`, `updateMyDateOfBirth(dateOfBirth: string): Promise<AuthUser>`

- [ ] **Step 1: Kiểm tra điểm tích hợp hiện tại (recon trong lúc làm)**

Đọc `Topbar.tsx` quanh chuông tin nhắn và props từ `App.tsx` (badge tin nhắn), `AuthPage.tsx` form register (~dòng 99-106 và khối ô nhập role), `Classroom.tsx` `handleToggleConsent`. Ghi nhận cách hiển thị lỗi hiện có để tái dùng, không tạo pattern mới.

- [ ] **Step 2: Implement types + client**

Bổ sung đúng các interface/hàm ở Interfaces; `register` gửi thêm `dateOfBirth: input.dateOfBirth || undefined`.

- [ ] **Step 3: Implement form ngày sinh + chuông thông báo**

- `AuthPage`: thêm state `dateOfBirth`, ô `<input type="date">` hiển thị ở chế độ register (gắn nhãn "Ngày sinh" + chú thích bắt buộc với học sinh); submit truyền kèm `dateOfBirth` (bỏ qua khi rỗng với TEACHER).
- `Topbar`: thêm nút chuông thứ hai (icon `Bell` khác với chuông tin nhắn hiện tại nếu trùng icon thì đổi chuông tin nhắn sang `MessageCircle` — giữ badge tin nhắn nguyên trạng); badge = unread count (fetch khi mount và sau khi mở/đánh dấu); click mở panel tuyệt đối chứa danh sách tối đa hiển thị theo CSS hiện có, nút "Đánh dấu tất cả đã đọc"; click từng thông báo chưa đọc → `markNotificationRead` rồi cập nhật state cục bộ. Đóng panel bằng click ra ngoài/Escape theo pattern modal hiện có trong file (`useDialogFocus` nếu phù hợp).
- `Classroom.tsx`: nếu `handleToggleConsent` hiện nuốt lỗi, hiển thị `error.message` từ API bằng cơ chế toast/banner sẵn có của trang (đặc biệt mã `GUARDIAN_CONSENT_REQUIRED`).

- [ ] **Step 4: Verify frontend**

Run: `npm run lint` và `npx tsc -b`
Expected: lint exit 0 (chấp nhận các warning `set-state-in-effect` có từ trước, không tăng số lượng đáng kể), tsc không lỗi.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/api/client.ts src/pages/AuthPage.tsx src/components/Topbar.tsx src/styles/shell.css src/pages/Classroom.tsx
git commit -m "feat: date of birth form and notifications bell"
```

### Task 6: Migration dev DB + DataInitializer nhánh cũ + tài liệu + kiểm chứng cuối

**Files:**
- Modify: `backend/src/main/resources/db/dev-migration.sql` (bổ sung nếu Task 1–3 chưa thêm đủ: `organizations` 4 cột DEFAULT cho hàng cũ)
- Modify: `backend/src/main/java/com/eduroom/backend/config/DataInitializer.java` (nhánh dữ liệu cũ ~dòng 138-142: không seed lại user, chỉ đảm bảo không vỡ — kiểm tra thực tế)
- Modify: `Edu_Room/README.md`, `Edu_Room/backend/README.md` (bỏ ghi chú SRS v1.1/12 bảng/3 test; thêm API notifications, PATCH settings, PATCH /auth/me; ghi rõ phạm vi P0 này)
- Test: toàn bộ test suite

**Interfaces:**
- Consumes: mọi thay đổi Task 1–5.
- Produces: DB dev file hiện có khởi động được; tài liệu khớp code.

- [ ] **Step 1: Rà soát migration cho hàng cũ**

Đảm bảo `dev-migration.sql` chứa idempotent: `users.date_of_birth DATE`; `organizations.timezone VARCHAR(50)`, `allow_recording BOOLEAN`, `allow_ai BOOLEAN`, `recording_retention_days INT` kèm `UPDATE` đặt mặc định cho hàng null (timezone `Asia/Ho_Chi_Minh`, hai cờ `TRUE`, retention `365`); `consents` các cột mới + UPDATE backfill như Task 3. Bảng `notifications` để Hibernate tạo (không khai trong SQL vì sql.init chạy trước Hibernate).

- [ ] **Step 2: Kiểm chứng khởi động với DB dev hiện có**

Chạy backend ở profile dev (`.\mvnw.cmd spring-boot:run`, cổng mặc định 8080; nếu bận dùng `SERVER_PORT`), chờ log khởi động thành công và `GET /actuator/health` trả UP; đăng nhập bằng tài khoản seed cũ (`chung@eduroom.vn`) qua `POST /api/auth/login` → 200. Dừng tiến trình sau khi kiểm tra.

- [ ] **Step 3: Cập nhật README**

Root README: sửa dòng "bám theo SRS v1.1... 12 bảng" thành mô tả phạm vi hiện tại (bao gồm P0 pháp lý + thông báo, và phần chưa làm); sửa ghi chú phòng học (danh sách người tham gia đã lấy từ API), số test class. Backend README: sửa "32 bảng lõi" thành 34 + ghi các bảng P0 đã có, thêm endpoint mới vào bảng API, sửa số test luồng và đoạn frontend.

- [ ] **Step 4: Chạy kiểm chứng toàn bộ**

Run lần lượt:
- `.\mvnw.cmd test` (trong `backend/`) — Expected: BUILD SUCCESS, toàn bộ test pass (4 class cũ + `P0LegalFlowTest`).
- `npm run lint` — Expected: exit 0.
- `npm run build` — Expected: `tsc -b && vite build` thành công.

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/resources/db/dev-migration.sql backend/src/main/java/com/eduroom/backend/config/DataInitializer.java README.md backend/README.md
git commit -m "docs: align READMEs and dev migration with P0 legal scope"
```

---

## Tự rà soát plan theo spec

- **Spec coverage:** Mục 1 (ngày sinh) → Task 1; Mục 2 (cờ tổ chức) → Task 2; Mục 3 (Consent + cổng ghi hình) → Task 3; Mục 4 (thông báo) → Task 4; Mục 5 (migration/seed) → Task 1/3/6; Kiểm thử → mỗi task có test riêng + Task 6 chạy toàn bộ; Ngoài phạm vi → Global Constraints cấm làm; 6 quyết định builder-check → Task 1 (PATCH /me + null), Task 3 (global consent, ghi hộ), Task 5 (form ngày sinh, chuông riêng), Task 6 (backfill).
- **Type consistency:** `CreateConsentCommand`/`ConsentDto` dùng thống nhất giữa Task 3 và Task 5 (`SubmitConsentInput` optional mirror); `OrgDto` mở rộng một lần ở Task 2, các task sau không đổi nữa; tên hàm notification (`fetchNotifications`, `fetchUnreadNotificationCount`, `markNotificationRead`, `markAllNotificationsRead`) thống nhất Task 4 (backend) ↔ Task 5 (frontend client).
- **Review focus:** cả 5 dòng đều có test sở hữu ở Task ghi kèm (null-DOB supplement: Task 1+3; global/withdrawn: Task 3; DB dev cũ: Task 6 Step 2; actor-exclusion/404 read: Task 4; ghi hộ 403/guardian 400: Task 3).
- **Tỷ lệ:** plan dài hơn spec nhưng mỗi bước là một hành động kiểm chứng được; code mẫu chỉ ở mức chữ ký/test khung, phần thân logic để người làm tự viết theo pattern dự án.
