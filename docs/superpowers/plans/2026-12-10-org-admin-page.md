# Org-Admin Page (Admin tổ chức + trợ giảng mẫu) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Org-ADMIN (thành viên ACTIVE có vai trò ADMIN trong tổ chức) có trang quản trị tổ chức trên UI với 6 tab (Tổng quan, Thành viên, Khóa học, Cài đặt, Consent, Nhật ký) trong phạm vi tổ chức mình quản lý; thêm tài khoản trợ giảng mẫu.

**Architecture:** Mở rộng `AdminPage` hiện có thay vì tạo trang riêng: cổng truy cập tính theo `OrgDto.myRole/myStatus` thay vì chỉ role toàn cục, danh sách tổ chức chọn được lọc theo quyền, backend bổ sung danh sách Consent theo tổ chức + nới quyền đọc audit theo tổ chức + ghi `organizationId` vào nhật ký ở các luồng thuộc tổ chức. Backend nền là code worktree hiện tại (đã có `AuditService.record(...)` kèm org, `recent(page,size,organizationId)`, export CSV theo org) — khác biệt với HEAD được ghi trong ledger khi commit.

**Tech Stack:** Java 21 + Spring Boot 4.2 (backend, JUnit 5 + MockMvc + H2 test), React 19 + TypeScript + Vite (frontend, tsc/lint/build), hệ thiết kế EduRoom Studio đã áp dụng.

**Spec:** `docs/superpowers/specs/2026-12-10-org-admin-page-design.md`

## Global Constraints

- Cổng frontend chỉ tính org-ADMIN khi `myRole === 'ADMIN'` **và** thành viên ACTIVE; backend là chốt chặn thật (`OrganizationService.isOrgAdmin` chỉ tính ACTIVE).
- Consent ghi hộ: client gửi `organizationId` của tổ chức đang chọn; backend chỉ chấp nhận khi người gọi là org-ADMIN của đúng tổ chức đó **và** chủ thể là thành viên của tổ chức; đường tự đồng thuận giữ nguyên quy tắc chống giả mạo (lệch tổ chức suy ra → 400 `ORGANIZATION_MISMATCH`).
- Audit: global ADMIN xem được mọi phạm vi; org-ADMIN chỉ xem/xuất được khi truyền đúng `organizationId` của tổ chức mình quản lý, thiếu hoặc khác tổ chức → 403.
- Form ghi hộ gồm cả cấp mới (givenBy SELF/GUARDIAN, thông tin giám hộ, `childAssent`) và thu hồi theo dòng (`granted=false`, không cần thông tin giám hộ); backend là nơi chặn theo tuổi qua `GUARDIAN_CONSENT_REQUIRED`.
- Xuất CSV nhật ký dùng endpoint backend kèm `organizationId` khi đang ở phạm vi org-admin (bỏ cơ chế tự sinh CSV từ 100 dòng của client cho phạm vi này).
- Seed backfill phải idempotent cho DB dev đã có dữ liệu (không nhân đôi user/thành viên khi khởi động lại); không sửa vai trò org của tài khoản giáo viên mẫu chính (`chung@...`) — nâng `mai.anh@eduroom.vn` lên org-ADMIN của tổ chức demo.
- Ngoài phạm vi: PARENT_LINKS/SCR-07, ROOMS/SCR-12, danh mục môn riêng SCR-08, PLANS/SUBSCRIPTIONS, thay đổi mô hình `User.role` toàn cục.
- Frontend không tăng warning lint so baseline 17; backend toàn bộ test phải xanh.

## Review Focus

- Org-ADMIN của tổ chức A giả mạo `organizationId` của tổ chức B khi ghi hộ consent, đọc danh sách consent hoặc đọc audit của B phải bị 400/403 — Task 1 test cả ba đường.
- Org-ADMIN ở trạng thái INVITED/LOCKED không vào được trang (cổng `myStatus`) và API vẫn chặn — Task 1/3 kiểm chứng.
- Tab Nhật ký theo tổ chức bị trống vì luồng nghiệp vụ không ghi `organizationId` — Task 2 test từng luồng chính (cài đặt tổ chức, tạo lớp, tạo buổi, tạo bài, consent) sinh dòng audit đúng org.
- Consent ghi hộ cho học sinh thuộc nhiều tổ chức rơi vào tổ chức đầu tiên của học sinh thay vì tổ chức đang chọn trên UI — Task 1 test đa tổ chức.
- Backfill seed chạy lại làm nhân đôi tài khoản trợ giảng/thành viên hoặc hạ vai trò Mai Anh — Task 2 test gọi initializer lần hai.

---

### Task 1: Backend — myStatus, Consent theo tổ chức, quyền audit theo org, ghi hộ đa tổ chức

**Files:**
- Modify: `backend/src/main/java/com/eduroom/backend/service/OrganizationService.java` (`OrgDto` thêm `myStatus`, `toDto` điền từ membership)
- Modify: `backend/src/main/java/com/eduroom/backend/repository/ConsentRepository.java` (thêm truy vấn theo org)
- Modify: `backend/src/main/java/com/eduroom/backend/service/ConsentService.java` (`listByOrganization`, nới `resolveOrganization` cho đường ghi hộ)
- Modify: `backend/src/main/java/com/eduroom/backend/web/ConsentController.java` (`GET /organization/{id}`)
- Modify: `backend/src/main/java/com/eduroom/backend/web/AuditController.java` (bỏ `@PreAuthorize` cấp lớp, kiểm tra theo từng request)
- Test: `backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java` (thêm test mới)

**Interfaces:**
- Consumes: `OrganizationService.isOrgAdmin(orgId, me)`, `isTenantMember(orgId, userId)`, `loadOrg(orgId)` hiện có; `ConsentDto` hiện có (giữ nguyên hình dạng).
- Produces:
  - `OrgDto(..., int recordingRetentionDays, String myStatus)` — `myStatus` là tên enum `OrgMember.Status` của người gọi trong tổ chức đó, `null` khi không phải thành viên (global admin không phải thành viên vẫn null).
  - `ConsentRepository.findByOrganizationIdOrderByDecidedAtDesc(Long organizationId)`
  - `ConsentService.listByOrganization(long orgId, AppUserPrincipal me): List<ConsentDto>` — global ADMIN hoặc org-ADMIN ACTIVE của org đó; khác → 403. Giới hạn 200 bản ghi mới nhất trong service.
  - `GET /api/consents/organization/{id}` trả `List<ConsentDto>`.
  - Audit guard trong `AuditController`: `organizationId == null` chỉ global ADMIN; có `organizationId` thì global ADMIN hoặc org-ADMIN ACTIVE của org đó; vi phạm → 403 (qua `ApiException.forbidden` hoặc giữ nguyên cơ chế trả 403 JSON của filter hiện có).
  - `resolveOrganization` thêm tham số `onBehalf`: khi true và `command.organizationId() != null`, chấp nhận tổ chức đó nếu caller là org-ADMIN của tổ chức **và** chủ thể là tenant member; không đạt một trong hai → giữ hành vi cũ (mismatch 400 hoặc derived). Khi false giữ nguyên logic P0.

- [ ] **Step 1: Write the failing tests**

Thêm vào `P0LegalFlowTest` (dùng helper sẵn có `registerTeacher/firstOrgId/createClass/registerStudent/addMember/enroll`):
- `orgConsentList_onlyOrgAdminOfThatOrg`: org A có học sinh đã có consent (ghi hộ bởi org-ADMIN của A hoặc tự đồng thuận ≥16 trong A); giáo viên thường thuộc A GET `/api/consents/organization/{A}` → 403; org-ADMIN của A → 200 thấy dòng consent đó; org-ADMIN của tổ chức B khác → 403.
- `auditByOrg_orgAdminScoped_globalStillWorks`: PATCH settings tổ chức A (đã có API) → GET `/api/audit-logs?organizationId={A}` bằng org-ADMIN của A → 200 có dòng `ORG_SETTINGS_UPDATED`; bằng org-ADMIN của B → 403; không truyền `organizationId` bằng org-ADMIN của A → 403; global admin không truyền → 200.
- `consentOnBehalf_multiOrgLandsInChosenOrg`: học sinh thuộc cả org A và org B (thêm thành viên cả hai); org-ADMIN của B ghi hộ với `organizationId=B` (đủ thông tin giám hộ nếu <16, hoặc học sinh ≥16 givenBy GUARDIAN vẫn hợp lệ) → 201 và consent xuất hiện trong danh sách consent của B, không xuất hiện trong danh sách của A.

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: FAIL (chưa có endpoint/myStatus/quyền audit theo org).

- [ ] **Step 3: Implement backend Task 1**

- `OrgDto`: thêm thành phần cuối `String myStatus`; trong `toDto` lấy từ `membership(orgId, me)` (map status name, null khi không có membership) — lưu ý `toDto` hiện tính `myRole` qua `me.isAdmin() ? "ADMIN" : membership...`: giữ nguyên myRole, chỉ thêm myStatus từ membership thật (kể cả khi global admin không phải thành viên → null).
- `ConsentRepository`: thêm derived query ở Interfaces.
- `ConsentService.listByOrganization`: kiểm tra quyền như Interfaces (dùng `organizationService.isOrgAdmin` + `me.isAdmin()`), truy vấn org, giới hạn 200, map `toDto`.
- `ConsentService.resolveOrganization(command, session, subject, onBehalf, caller)`: nhánh ghi hộ theo Interfaces; giữ nguyên các nhánh còn lại và thông điệp lỗi P0.
- `ConsentController`: thêm endpoint `GET /organization/{id}` gọi service với `CurrentUser.require()`.
- `AuditController`: bỏ `@PreAuthorize` cấp lớp; thêm kiểm tra trong `list` và `exportCsv` theo guard ở Interfaces (inject `OrganizationService`); giữ nguyên chữ ký query hiện tại (`page/size/organizationId`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: PASS toàn bộ (cả test cũ của P0).

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/service/OrganizationService.java backend/src/main/java/com/eduroom/backend/repository/ConsentRepository.java backend/src/main/java/com/eduroom/backend/service/ConsentService.java backend/src/main/java/com/eduroom/backend/web/ConsentController.java backend/src/main/java/com/eduroom/backend/web/AuditController.java backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java
git commit -m "feat: organization-scoped consent list and audit access"
```

### Task 2: Backend — ghi audit kèm organizationId + seed backfill (org-admin mẫu, trợ giảng mẫu)

**Files:**
- Modify: `backend/src/main/java/com/eduroom/backend/service/OrganizationService.java` (audit các thao tác tổ chức kèm orgId)
- Modify: `backend/src/main/java/com/eduroom/backend/service/ConsentService.java` (audit consent kèm org đã resolve)
- Modify: `backend/src/main/java/com/eduroom/backend/service/ClassService.java` (tạo/sửa/xóa lớp, ghi danh/rút kèm org của lớp)
- Modify: `backend/src/main/java/com/eduroom/backend/service/SessionService.java` (tạo/bắt đầu/kết thúc/hủy buổi kèm org của lớp)
- Modify: `backend/src/main/java/com/eduroom/backend/service/AssignmentService.java` (tạo bài, chấm, công bố kèm org của lớp)
- Modify: `backend/src/main/java/com/eduroom/backend/service/MaterialService.java` (tạo tài liệu kèm org nếu tài liệu gắn lớp/tổ chức suy được, ngược lại org null như cũ)
- Modify: `backend/src/main/java/com/eduroom/backend/service/PollService.java` (tạo poll/bầu kèm org của buổi)
- Modify: `backend/src/main/java/com/eduroom/backend/config/DataInitializer.java` (seed mới + backfill idempotent)
- Test: `backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java`

**Interfaces:**
- Consumes: `AuditService.record(User actor, Long organizationId, String action, String entityType, Long entityId, String details, Object oldValue, Object newValue)` hiện có ở worktree (dòng 102-105) — gọi với `oldValue=null, newValue=null` để giữ nguyên nội dung details cũ; `listByOrganization` + audit guard của Task 1.
- Produces:
  - Dòng audit của các luồng trên có `organizationId` đúng với tổ chức của lớp/buổi/tổ chức liên quan (null chỉ khi entity không thuộc tổ chức nào).
  - Seed: tài khoản `mai.anh@eduroom.vn` là OrgMember ADMIN của tổ chức demo; tài khoản `assistant@eduroom.vn` / `Assistant123!` tồn tại với role toàn cục ASSISTANT và OrgMember ASSISTANT trong tổ chức demo; cả hai đường (DB trống và DB cũ qua `ensureDefaultOrganization`) đều tạo được và chạy lại không nhân đôi.

- [ ] **Step 1: Write the failing tests**

Thêm vào `P0LegalFlowTest`:
- `auditRows_carryOrganizationId`: với org riêng của giáo viên test: PATCH settings, tạo lớp, tạo buổi học, tạo bài tập, ghi hộ consent → sau mỗi bước, GET `/api/audit-logs?organizationId={org}` (bằng global admin seed hoặc org-ADMIN) chứa các action tương ứng (`ORG_SETTINGS_UPDATED`, `CLASS_CREATED`, `SESSION_CREATED`, `ASSIGNMENT_CREATED`, `CONSENT_GRANTED`).
- `seedBackfill_orgAdminAndAssistantExistAndIdempotent`: `GET /api/organizations/mine` bằng token `mai.anh@eduroom.vn/Teacher123!` cho tổ chức demo có `myRole=ADMIN`, `myStatus=ACTIVE`; đăng nhập `assistant@eduroom.vn/Assistant123!` thành công và `GET /api/auth/me` trả role ASSISTANT; gọi lại seed (`dataInitializer.run(null)` qua `@Autowired DataInitializer` — nếu chữ ký run nhận `ApplicationArguments`, truyền mock/no-op theo khuôn test hiện có) rồi kiểm tra vẫn chỉ có một tài khoản assistant (đăng nhập lại được, danh sách thành viên tổ chức demo không nhân đôi assistant).

- [ ] **Step 2: Run tests to verify they fail**

Run: `.\mvnw.cmd test -Dtest=P0LegalFlowTest`
Expected: FAIL (audit chưa có orgId; chưa có tài khoản trợ giảng; Mai Anh chưa là org-ADMIN).

- [ ] **Step 3: Implement audit wiring**

Ở mỗi call site `auditService.log/logById` thuộc các service trong Files: đổi sang `record(actor, organizationId, action, entityType, entityId, details, null, null)` với organizationId suy từ entity liên quan (lớp → `getOrganization()?.getId()`, buổi học → lớp của buổi, consent → `organization` đã resolve, tổ chức → chính tổ chức đó). Giữ nguyên action/details/IP tự resolve của `record`. Không đổi các luồng cá nhân (auth, todo) ngoài phạm vi.

- [ ] **Step 4: Implement seed + backfill**

- Nhánh seed mới: `saveOrgMember(demoOrg, maiAnh, OrgMember.Role.ADMIN)` thay TEACHER; tạo thêm `saveUser("assistant@eduroom.vn", "Assistant123!", "Trợ giảng EduRoom", User.Role.ASSISTANT)` và `saveOrgMember(demoOrg, assistant, OrgMember.Role.ASSISTANT)` (đặt cạnh các giáo viên/học sinh hiện có).
- Nhánh `ensureDefaultOrganization()` (DB cũ): sau khi gán tổ chức mặc định như hiện tại, bổ sung idempotent: tìm user theo email `mai.anh@eduroom.vn` — nếu có OrgMember trong demo org mà role != ADMIN thì cập nhật lên ADMIN (nếu chưa có thì tạo mới qua `saveOrgMember`); tìm user `assistant@eduroom.vn` — chưa có thì tạo user + OrgMember ASSISTANT ACTIVE, đã có thì đảm bảo có OrgMember ASSISTANT (dùng đúng helper `saveOrgMember` sẵn có vốn chỉ tạo khi chưa tồn tại).
- Cập nhật bảng tài khoản mẫu trong `backend/README.md` và `README.md` (thêm assistant, ghi rõ Mai Anh là org-ADMIN demo) — để Task 5 gộp vào nếu tiện, nhưng ghi nhớ trong ledger.

- [ ] **Step 5: Run tests to verify they pass**

Run: `.\mvnw.cmd test`
Expected: PASS toàn bộ (backend không regression, gồm các test seed cũ).

- [ ] **Step 6: Commit**

```bash
git add backend/src/main/java/com/eduroom/backend/service/OrganizationService.java backend/src/main/java/com/eduroom/backend/service/ConsentService.java backend/src/main/java/com/eduroom/backend/service/ClassService.java backend/src/main/java/com/eduroom/backend/service/SessionService.java backend/src/main/java/com/eduroom/backend/service/AssignmentService.java backend/src/main/java/com/eduroom/backend/service/MaterialService.java backend/src/main/java/com/eduroom/backend/service/PollService.java backend/src/main/java/com/eduroom/backend/config/DataInitializer.java backend/src/test/java/com/eduroom/backend/P0LegalFlowTest.java
git commit -m "feat: record organization audit rows and seed org-admin/assistant accounts"
```

### Task 3: Frontend — mở cổng org-admin (App, Sidebar, AdminPage lọc tổ chức, audit theo org)

**Files:**
- Modify: `src/types.ts` (`OrganizationItem.myStatus?: string`)
- Modify: `src/api/client.ts` (`fetchAuditLogs(page, size, organizationId?)`; `exportAuditLogsCsv(organizationId?)` tham số hoá theo cơ chế tải hiện có của hàm)
- Modify: `src/App.tsx` (điều kiện xem page `admin`, prop `orgAdminOnly` xuống AdminPage, prop `canManageOrganization` xuống Sidebar)
- Modify: `src/components/Sidebar.tsx` (mục "Quản trị tổ chức" khi `canManageOrganization` và không phải global ADMIN)
- Modify: `src/pages/AdminPage.tsx` (prop `orgAdminOnly`, lọc danh sách tổ chức chọn được, tải audit theo org đang chọn, nút xuất CSV gọi backend kèm org)

**Interfaces:**
- Consumes: `OrgDto.myStatus` (Task 1), audit guard theo org (Task 1), `fetchAuditLogs` hiện tại ở `src/api/client.ts:1616`.
- Produces:
  - `AdminPage` thêm prop tùy chọn `orgAdminOnly?: boolean` (mặc định false). Khi true: danh sách tổ chức hiển thị chỉ gồm tổ chức có `myRole==='ADMIN' && myStatus!=='LOCKED' && myStatus!=='INVITED' && myStatus!=='DISABLED'` (thiếu `myStatus` coi như ACTIVE để tương thích phiên đăng nhập cũ); audit tải với `organizationId` của tổ chức đang chọn; xuất CSV gọi backend kèm org đó.
  - Hằng số dùng chung phía frontend (đặt trong `AdminPage.tsx` hoặc `App.tsx` khi cần cả hai nơi): `hasActiveOrgAdmin(organizations)` — export từ `src/types.ts`? Không: đặt hàm nhỏ trong `src/App.tsx` và truyền boolean xuống Sidebar/AdminPage qua props như trên (tránh sửa types bằng hàm).
  - `fetchAuditLogs(page = 0, size = 100, organizationId?: number | null)`; `exportAuditLogsCsv(organizationId?: number | null)` giữ nguyên cơ chế tải của hàm hiện có, chỉ thêm query param khi có org.

- [ ] **Step 1: Verify RED bằng typecheck hiện tại**

Run: `npx tsc -b`
Expected: PASS ở baseline hiện tại (điểm đỏ của task này là hành vi: org-ADMIN không thấy mục quản trị) — ghi lại bằng kiểm chứng tay ở Step 4 trước khi sửa: đăng nhập `mai.anh@eduroom.vn` không thấy mục "Quản trị tổ chức" trong Sidebar.

- [ ] **Step 2: Sửa types + client**

Thêm `myStatus?: string` vào `OrganizationItem`; mở rộng chữ ký hai hàm client như Interfaces (giữ nguyên hành vi khi không truyền org).

- [ ] **Step 3: Sửa cổng truy cập App/Sidebar/AdminPage**

- `App.tsx`: tính `canManageOrganization` từ `session.organizations` bằng đúng điều kiện ở Interfaces; thay điều kiện `role==='ADMIN'` ở ba nơi (trang mặc định sau đăng nhập giữ nguyên chỉ global ADMIN vào thẳng `admin`; effect chặn page và khối render page `admin` nới thành *global ADMIN hoặc canManageOrganization*); truyền `canManageOrganization` xuống Sidebar và `orgAdminOnly={!isGlobalAdmin}` xuống AdminPage (cùng các prop hiện có).
- `Sidebar.tsx`: nhận prop mới `canManageOrganization?: boolean`; khi true và không phải global ADMIN, thêm mục `{ page: 'admin', label: 'Quản trị tổ chức', icon: 'verified_user' }` vào nhóm Hệ thống (trước mục Tài khoản) với đúng mẫu render nav-item hiện có.
- `AdminPage.tsx`: nhận prop `orgAdminOnly`; lọc `orgList` hiển thị theo điều kiện Interfaces (áp dụng cả khi khởi tạo state lẫn khi `refreshOrganizations` tải lại); `loadAuditLogs` truyền `organizationId` đang chọn khi `orgAdminOnly`, ngược lại giữ nguyên toàn hệ thống; nút xuất CSV ở tab Nhật ký: khi `orgAdminOnly` gọi `exportAuditLogsCsv(activeOrganizationId)`, ngược lại giữ cơ chế hiện tại.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS, lint warning không tăng so baseline 17. Kiểm tra tay trên app: `mai.anh@eduroom.vn` thấy mục Quản trị tổ chức, mở trang chỉ thấy tổ chức demo, tab Nhật ký chỉ có dòng của tổ chức demo; `chung@eduroom.vn` không thấy mục này; admin toàn hệ thống giữ nguyên.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/api/client.ts src/App.tsx src/components/Sidebar.tsx src/pages/AdminPage.tsx
git commit -m "feat: open admin page to organization admins scoped by org"
```

### Task 4: Frontend — tab Cài đặt tổ chức + tab Consent trong AdminPage

**Files:**
- Modify: `src/api/client.ts` (`fetchOrgConsents(organizationId)`)
- Modify: `src/pages/AdminPage.tsx` (thêm 2 tab `settings` | `consents` vào `AdminTab`, nội dung hai tab, tải consent khi mở tab/chọn org)
- Modify: `src/styles/admin.css` (style cho form cài đặt + bảng consent + form ghi hộ, dùng token sẵn có)

**Interfaces:**
- Consumes: `updateOrganizationSettings` đã có ở `src/api/client.ts:532` với `UpdateOrganizationSettingsInput` (`src/types.ts:62`); `submitConsent` đã hỗ trợ `subjectUserId/givenBy/guardian*/childAssent/organizationId` từ đợt P0; endpoint `GET /api/consents/organization/{id}` (Task 1).
- Produces:
  - `AdminTab` mở rộng: `'overview' | 'members' | 'courses' | 'settings' | 'consents' | 'audit'`; tabs array thêm `{ key: 'settings', label: 'Cài đặt tổ chức', icon: 'settings' }` và `{ key: 'consents', label: 'Consent tổ chức', icon: 'verified_user' }` (icon là tên Material — AdminPage dùng `Icon name={item.icon}` sau đợt restyle).
  - `fetchOrgConsents(organizationId: number): Promise<ConsentItem[]>` gọi `GET /consents/organization/{id}`.

- [ ] **Step 1: Thêm client + tab Cài đặt**

- `client.ts`: thêm `fetchOrgConsents` như Interfaces.
- `AdminPage.tsx`: mở rộng `AdminTab` + tabs array; state của form cài đặt khởi tạo từ `selectedOrganization` (timezone, allowRecording, allowAi, recordingRetentionDays) và đồng bộ lại khi đổi tổ chức; nút Lưu gọi `updateOrganizationSettings(activeOrganizationId, payload)` rồi `refreshOrganizations()` + thông báo qua `onNotify` theo mẫu hiện có của trang; lỗi hiển thị bằng `errorMessage` như các thao tác khác.

- [ ] **Step 2: Thêm tab Consent**

- Tải danh sách consent của org đang chọn khi mở tab hoặc đổi org (`fetchOrgConsents`), bảng cột: Chủ thể (tên userId — API trả `userId`, hiển thị kèm email tra từ danh sách thành viên đã tải nếu có), Mục đích, Người đồng thuận (`givenBy` + `guardianName`), Trạng thái (badge VALID/WITHDRAWN), Thời điểm (`decidedAt`), Phiên bản chính sách.
- Form ghi hộ: chọn học sinh từ `members` (role STUDENT), mục đích (`RECORDING`/`AI_SUMMARY`), `givenBy` (SELF/GUARDIAN), khi GUARDIAN hiện thêm trường tên/quan hệ/liên hệ người giám hộ và checkbox `childAssent`; gửi `organizationId` của org đang chọn; thành công thì tải lại danh sách.
- Nút **Thu hồi** trên từng dòng đang VALID: gọi `submitConsent({ subjectUserId, purpose, granted: false, organizationId })` (không kèm thông tin giám hộ), thành công tải lại danh sách; lỗi hiện qua `onNotify(errorMessage(...))` như mẫu trang.

- [ ] **Step 3: Style các tab mới trong admin.css**

Form cài đặt dùng layout form hiện có của AdminPage (`form-field`/`input-with-icon` trong shell.css dùng chung được thì tái sử dụng class sẵn); bảng consent dùng class bảng hiện có của AdminPage; không thêm màu/CSS hệ mới.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS, warning không tăng. Kiểm tra tay bằng `mai.anh@eduroom.vn`: đổi một cờ cài đặt (ví dụ tắt allowAi) lưu thành công và tải lại trang vẫn giữ; ghi hộ consent cho một học sinh đủ 16+ bằng givenBy GUARDIAN hiện dòng VALID trong tab; bấm Thu hồi thấy trạng thái WITHDRAWN.

- [ ] **Step 5: Commit**

```bash
git add src/api/client.ts src/pages/AdminPage.tsx src/styles/admin.css
git commit -m "feat: add organization settings and consent tabs for org admins"
```

### Task 5: Kiểm chứng cuối + tài liệu tài khoản mẫu

**Files:**
- Modify: `README.md`, `backend/README.md` (bảng tài khoản mẫu + mô tả trang quản trị tổ chức)

**Interfaces:**
- Consumes: toàn bộ task trước.

- [ ] **Step 1: Cập nhật tài liệu tài khoản mẫu**

`README.md` (bảng hoặc đoạn tài khoản mẫu dev) và `backend/README.md` (bảng ở mục Chạy thử): thêm dòng trợ giảng `assistant@eduroom.vn / Assistant123!`, ghi chú `mai.anh@eduroom.vn` là org-ADMIN của tổ chức demo (thấy mục Quản trị tổ chức), mô tả ngắn trang quản trị tổ chức và điều kiện truy cập (myRole ADMIN + ACTIVE).

- [ ] **Step 2: Chạy kiểm chứng toàn bộ**

Run lần lượt:
- `.\mvnw.cmd test` (trong `backend/`) — Expected: BUILD SUCCESS toàn bộ test.
- `npx tsc -b`, `npm run lint`, `npm run build` — Expected: PASS, lint không tăng warning so baseline 17.
- Kiểm tra cây HEAD sạch: tạo worktree tạm từ HEAD, `npm ci`, `npx tsc -b`, `npm run build` — Expected: PASS; gỡ worktree tạm sau khi kiểm tra.

- [ ] **Step 3: Commit**

```bash
git add README.md backend/README.md
git commit -m "docs: document org-admin access and assistant demo account"
```

---

## Tự rà soát plan theo spec

- **Spec coverage:** Mục tiêu 1 (cổng org-admin ở App/Sidebar/AdminPage) → Task 3; Mục tiêu 2 (6 tab, gồm Cài đặt SCR-05 và Consent) → Task 3 (gate/audit) + Task 4 (settings/consent tabs); Mục tiêu 3 (backend consent-theo-org, quyền audit, ghi orgId) → Task 1 + Task 2; Mục tiêu 4 (seed trợ giảng + org-admin mẫu + backfill) → Task 2; Kiểm thử → Task 1/2 test backend, Task 3/4 kiểm chứng tay + build, Task 5 kiểm chứng cuối gồm cây HEAD sạch; Ngoài phạm vi → Global Constraints.
- **Quyết định builder-check:** (1) backfill idempotent → Task 2; (2) ghi hộ đa tổ chức gửi organizationId + backend ưu tiên khi caller là org-ADMIN → Task 1; (3) ghi audit gồm cả Session/Assignment/Material/Poll → Task 2; (4) form gồm cấp + thu hồi, backend chặn theo tuổi → Task 4; (5) xuất CSV qua backend kèm org → Task 3; (6) `myStatus` + cổng chỉ ACTIVE → Task 1 (DTO) + Task 3 (gate).
- **Loại nhất quán:** `OrgDto.myStatus` (Task 1) → `OrganizationItem.myStatus` (Task 3) → điều kiện lọc org ở AdminPage (Task 3); `fetchOrgConsents` (Task 4) khớp endpoint Task 1; `fetchAuditLogs(page,size,organizationId?)` (Task 3) khớp guard Task 1.
- **Review Focus:** giả mạo chéo tổ chức → test Task 1 cả consent-list lẫn audit; INVITED/LOCKED → myStatus Task 1 + cổng Task 3; audit trống do thiếu org → assert dòng audit Task 2; consent đa tổ chức rơi sai org → test Task 1; backfill nhân đôi → test gọi lại seed Task 2.
