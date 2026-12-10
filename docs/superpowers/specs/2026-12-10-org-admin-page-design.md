# Thiết kế: Trang quản trị tổ chức cho org-ADMIN (+ tài khoản trợ giảng mẫu)

- Ngày: 10/12/2026
- Trạng thái: Chờ duyệt sau builder-check
- Phạm vi đã chốt: Thiết kế trang org-admin theo Stitch, tái sử dụng AdminPage hiện có; trợ giảng giữ luồng giáo viên, chỉ thêm tài khoản mẫu.
- Căn cứ: Stitch project "Thiết Kế Giao Diện Dự Án" nhóm 2 (Admin tổ chức — Quản trị, Tuân thủ & Học vụ) gồm các màn hình *Quản trị Tổ chức & Hồ sơ Consent*, *SCR-05 Cấu hình Chính sách Quyền riêng tư Tổ chức*, *SCR-08 Danh mục Môn học & Khóa học*, *SCR-34 Nhật ký Kiểm toán*; code hiện tại trong `Edu_Room/` (backend worktree đã có hạ tầng audit theo tổ chức).

## Vấn đề hiện tại

- **Org-ADMIN chưa có giao diện.** Backend đã có API quản lý tổ chức theo quyền org-ADMIN (`OrganizationController`: thành viên, khóa học, `PATCH /{id}/settings` từ đợt P0) và `Consent` đã gắn `org_id` (P0), nhưng frontend chỉ mở trang quản trị cho `ADMIN` toàn hệ thống: `src/App.tsx:154` chặn page `admin` với mọi role toàn cục khác ADMIN, `src/App.tsx:445` chỉ render `AdminPage` cho global ADMIN, Sidebar chỉ hiện mục quản trị với global admin. Giáo viên là org-ADMIN (`OrgMember.role=ADMIN`, `OrganizationItem.myRole='ADMIN'` ở `src/types.ts:47`) đăng nhập chỉ thấy Dashboard giáo viên.
- **Audit chưa dùng được theo tổ chức.** Backend worktree đã có `AuditLog.organizationId/oldValue/newValue/ipAddress`, `AuditService.record(...)`, `recent(page,size,organizationId)` và export CSV theo tổ chức, nhưng `AuditController` vẫn khóa cứng `@PreAuthorize("hasRole('ADMIN')")` ở cấp lớp nên org-ADMIN không đọc được; đồng thời các service vẫn ghi audit bằng `log()` cũ không kèm `organizationId` nên nhật ký theo tổ chức sẽ trống.
- **Consent theo tổ chức chưa xem được.** `ConsentService` chỉ có `mine()` của chính người gọi; org-ADMIN chưa có cách xem danh sách đồng thuận trong tổ chức của mình (màn hình *Quản trị & Hồ sơ Consent* của Stitch).
- **Chưa có tài khoản trợ giảng mẫu.** Seed hiện có admin, giáo viên, học sinh, phụ huynh — không có `ASSISTANT`, nên không demo được luồng trợ giảng (vốn dùng chung giao diện giáo viên: `Sidebar.tsx:65-66`, `Dashboard.tsx:678`, `Classroom.tsx:267`).

## Mục tiêu

1. Org-ADMIN (vai trò ADMIN trong một tổ chức) thấy mục **Quản trị tổ chức** trên Sidebar và mở được trang quản trị trong phạm vi tổ chức mình quản lý; global ADMIN giữ nguyên quyền toàn hệ thống như hiện tại.
2. Trang quản trị theo tổ chức gồm các tab: **Tổng quan** (thông tin tổ chức + cài đặt), **Thành viên**, **Khóa học**, **Cài đặt tổ chức** (timezone, allow_recording, allow_ai, retention — SCR-05), **Consent** (danh sách đồng thuận của tổ chức + ghi hộ), **Nhật ký** (audit lọc theo tổ chức, SCR-34).
3. Backend bổ sung tối thiểu: danh sách Consent theo tổ chức; nới quyền đọc audit theo tổ chức; ghi `organizationId` vào nhật ký ở các luồng thuộc tổ chức.
4. Thêm tài khoản trợ giảng mẫu vào seed; luồng trợ giảng giữ nguyên (nhóm giáo viên), không tạo trang riêng.

## Cách làm đã cân nhắc

- **Đã chọn — Mở rộng AdminPage hiện tại theo org:** dùng lại toàn bộ AdminPage (đã có chọn tổ chức, tab thành viên/khóa học theo org, audit) và thêm 2 tab mới (Cài đặt, Consent); quyền truy cập tính theo `myRole==='ADMIN'` của từng tổ chức. Ít code trùng nhất, một nơi bảo trì cho cả global admin và org-admin.
- Loại — Trang `OrgAdminPage` riêng tách bạch: sạch vai trò hơn trên lý thuyết nhưng nhân đôi logic thành viên/khóa học/audit với AdminPage và dễ lệch nhau về sau.
- Loại — Chỉ thêm menu/tài khoản mẫu mà không làm trang: org-ADMIN vẫn không quản lý được tổ chức trên UI, không đạt yêu cầu.

## Thiết kế chi tiết

### Quyền truy cập (frontend)

- `App.tsx`: điều kiện xem trang `admin` đổi từ `role==='ADMIN'` (toàn cục) thành *global ADMIN hoặc có ít nhất một tổ chức với `myRole==='ADMIN'`* (đọc từ `session.organizations`, đã có sẵn ở `src/types.ts:47`). Áp dụng thống nhất cho: trang mặc định sau đăng nhập (chỉ global ADMIN mới vào thẳng `admin`), effect chặn page, và khối render page. Truyền prop prop `orgAdminOnly` (true khi không phải global ADMIN) xuống AdminPage.
- `Sidebar.tsx`: thêm prop tùy chọn `canManageOrganization?: boolean` (App tính từ `session.organizations`). Khi true và không phải global ADMIN, hiện mục "Quản trị tổ chức" (`page: 'admin'`, icon `verified_user`) trong nhóm Hệ thống. Global ADMIN giữ nguyên nhóm hiện tại.
- `AdminPage`: danh sách tổ chức chọn được lọc theo vai trò: global ADMIN thấy mọi tổ chức của mình như hiện tại; org-admin chỉ thấy các tổ chức có `myRole==='ADMIN'`. Nếu danh sách lọc rỗng (không nên xảy ra khi đã qua cổng App) hiện trạng thái trống.

### Các tab của trang quản trị

Giữ nguyên tab Tổng quan/Thành viên/Khóa học hiện có (đã theo tổ chức đang chọn), thêm:

- **Tab Cài đặt tổ chức:** form gồm timezone (ô nhập text kèm gợi ý `Asia/Ho_Chi_Minh`), bật/tắt ghi hình (`allowRecording`), bật/tắt AI (`allowAi`), thời hạn lưu ghi hình (số ngày). Lưu qua `updateOrganizationSettings` đã có sẵn ở client (`src/api/client.ts:532`); sau khi lưu thành công tải lại danh sách tổ chức. Chỉ org-ADMIN của tổ chức đang chọn (hoặc global ADMIN) sửa được — backend `PATCH /{id}/settings` đã kiểm tra `requireOrgAdmin` từ đợt P0.
- **Tab Consent:** bảng danh sách consent thuộc tổ chức đang chọn (chủ thể, mục đích, người đưa đồng thuận SELF/GUARDIAN + tên giám hộ, trạng thái VALID/WITHDRAWN, thời điểm quyết định, policy version) lấy từ endpoint mới; form ghi hộ gồm chọn học sinh trong tổ chức, mục đích (RECORDING/AI_SUMMARY), givenBy=GUARDIAN kèm thông tin giám hộ và `childAssent` khi áp dụng — gửi qua `submitConsent` với `subjectUserId` đã hỗ trợ ở P0 (backend đã kiểm tra org-ADMIN + membership của chủ thể + cổng giám hộ theo tuổi).
- **Tab Nhật ký:** giữ giao diện hiện tại nhưng tải audit theo `organizationId` đang chọn khi là org-admin (global ADMIN giữ hành vi hiện tại: tải toàn hệ thống); nút xuất CSV truyền kèm `organizationId` tương ứng.

### Backend bổ sung

1. **Consent theo tổ chức:** `ConsentRepository` thêm truy vấn theo `organization.id` (mới nhất trước, giới hạn vừa đủ cho bảng quản trị); `ConsentService.listByOrganization(orgId, me)` kiểm tra global ADMIN hoặc `OrganizationService.isOrgAdmin(orgId, me)` rồi trả DTO hiện có; endpoint `GET /api/consents/organization/{id}` trong `ConsentController`.
2. **Audit theo tổ chức:** bỏ `@PreAuthorize` cấp lớp ở `AuditController`; mỗi endpoint tự kiểm tra: global ADMIN được xem mọi phạm vi; org-ADMIN chỉ được truyền `organizationId` đúng tổ chức mình quản lý (thiếu `organizationId` hoặc khác tổ chức → 403). Tái sử dụng `AuditService.recentList(page,size,organizationId)` và `exportCsv(organizationId)` đã có ở worktree. Client `fetchAuditLogs` mở rộng thêm tham số `organizationId` tùy chọn.
3. **Ghi organizationId vào nhật ký:** chuyển các điểm ghi ở luồng thuộc tổ chức sang `AuditService.record(actor, organizationId, ...)` sẵn có: `OrganizationService` (tạo org, thêm/xóa trạng thái thành viên, tạo/sửa khóa học, cập nhật settings), `ConsentService` (consent cấp/thu hồi kèm org đã resolve), `ClassService` (tạo/sửa/xóa lớp, ghi danh/rút — org từ lớp). Các luồng không thuộc tổ chức (đăng nhập, đặt lại mật khẩu) giữ `log()` cũ với org null.

### Dữ liệu mẫu

- `DataInitializer`: nâng giáo viên Mai Anh thành `OrgMember` ADMIN của tổ chức demo (thay vì TEACHER) để tài khoản mẫu `mai.anh@eduroom.vn` demo được trang quản trị tổ chức; thêm tài khoản trợ giảng mẫu `assistant@eduroom.vn` / `Assistant123!` (role toàn cục ASSISTANT, thành viên tổ chức demo với vai trò ASSISTANT). Kiểm tra test backend hiện có không phụ thuộc vai trò org của Mai Anh ở mức TEACHER (các test dùng tài khoản/tổ chức riêng là chính).

## Kiểm thử

- Backend (test luồng mới trong `P0LegalFlowTest` hoặc test class tổ chức hiện có): org-ADMIN xem được consent của tổ chức mình và bị 403 với tổ chức khác; giáo viên thường bị 403 cả hai; đọc audit theo tổ chức đúng quyền (org-ADMIN của org A không đọc được org B, global ADMIN đọc được); ghi thành viên/consent tạo dòng audit có `organizationId` đúng.
- Chạy toàn bộ `mvn test` backend phải xanh (test seed có thể cần điều chỉnh nếu đang assert vai trò org của Mai Anh).
- Frontend: `npx tsc -b`, `npm run lint` (không tăng warning so baseline 17), `npm run build` PASS; kiểm tra trực tiếp trên app: đăng nhập `mai.anh@...` thấy mục Quản trị tổ chức và mở được 6 tab; tài khoản giáo viên thường không thấy mục này; tài khoản trợ giảng mẫu đăng nhập vào Dashboard giáo viên và điểm danh được như trước.

## Ngoài phạm vi

- SCR-07 Liên kết phụ huynh–học sinh và cổng phụ huynh tự xác nhận (GĐ2, chưa có `PARENT_LINKS`).
- SCR-08 Danh mục Môn học dạng danh mục riêng (đợt này môn học vẫn là trường `subject` trên khóa học; có thể gom nhóm hiển thị sau).
- SCR-12 Phòng học vật lý/ROOMS, Hybrid/Breakout (GĐ3, chưa có backend ROOMS).
- PLANS/SUBSCRIPTIONS và màn quản trị hệ thống của Stitch (chưa có backend gói dịch vụ).
- Đổi mô hình phân quyền toàn cục của `User.role` (giữ nguyên như các đợt trước; quyền tổ chức vẫn qua `OrgMember`).

## Quyết định bổ sung sau builder-check (10/12/2026)

Sáu điểm rà soát độc lập đã chốt như sau (đều là quyết định của người viết thiết kế):

1. **Seed cho DB dev cũ:** nhánh nâng cấp dữ liệu cũ trong `DataInitializer` cũng được bổ sung idempotent — nâng OrgMember của Mai Anh lên ADMIN nếu đang ở vai trò thấp hơn, tạo tài khoản trợ giảng mẫu nếu chưa có — để kiểm tra tay trên DB hiện tại không cần reset. Chạy lại seed không nhân đôi dữ liệu.
2. **Ghi hộ consent đa tổ chức:** form ghi hộ gửi kèm `organizationId` của tổ chức đang chọn. Backend nới `resolveOrganization` riêng cho đường ghi hộ: khi người gọi khác chủ thể, tổ chức do client gửi được chấp nhận nếu người gọi là org-ADMIN của tổ chức đó **và** chủ thể là thành viên của tổ chức; các trường hợp tự đồng thuận giữ nguyên quy tắc chống giả mạo từ đợt P0 (lệch tổ chức suy ra → 400).
3. **Phạm vi ghi audit theo tổ chức:** bao gồm cả `SessionService`, `AssignmentService`, `MaterialService`, `PollService` (suy tổ chức từ lớp/buổi học) bên cạnh `OrganizationService`, `ConsentService`, `ClassService` — nếu không, tab Nhật ký của org-admin sẽ thiếu sự kiện buổi học/điểm danh. Luồng không thuộc tổ chức (đăng nhập, đặt lại mật khẩu, todo cá nhân) giữ org null.
4. **Form ghi hộ consent:** gồm cả chiều cấp mới (chọn học sinh, mục đích, `givenBy` SELF/GUARDIAN, thông tin giám hộ, `childAssent`) và nút **Thu hồi** trên từng dòng đã cấp (gửi `granted=false`, không cần thông tin giám hộ). Frontend không tự phân nhánh theo tuổi (danh sách thành viên không có ngày sinh) — backend trả lỗi `GUARDIAN_CONSENT_REQUIRED` kèm hướng dẫn để người dùng sửa.
5. **Xuất CSV nhật ký:** chuyển nút xuất sang endpoint backend `exportCsv` kèm `organizationId` (tối đa 1000 dòng, có cột IP/old/new), thay cơ chế tự sinh CSV phía client từ 100 dòng đã tải; client `exportAuditLogsCsv` được tham số hoá theo tổ chức.
6. **Trạng thái thành viên ở cổng vào:** `OrgDto` thêm `myStatus`; cổng frontend chỉ tính org-ADMIN khi `myRole==='ADMIN'` và thành viên đang ACTIVE (không tính INVITED/LOCKED). Backend vẫn là chốt chặn thật ở mọi API (chỉ ACTIVE mới qua `isOrgAdmin`).

## Quyết định mở để builder tự xử lý

- Thứ tự và tên nhãn các tab mới trong AdminPage (đề xuất: Tổng quan | Thành viên | Khóa học | Cài đặt | Consent | Nhật ký).
- Consent cũ có `organizationId = null` (tạo trước trường org) không hiện trong tab Consent theo tổ chức ở đợt này (chỉ hiện consent đã gắn org); builder ghi nhận trong UI bằng chú thích nếu cần.
- Có tách màn hình Consent thành route riêng hay tab trong AdminPage (đề xuất: tab trong AdminPage như thiết kế trên).
