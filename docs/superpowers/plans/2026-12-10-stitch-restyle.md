# Stitch Restyle (giữ logic) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay toàn bộ lớp giao diện frontend bằng hệ thiết kế Stitch (palette MD3, Plus Jakarta Sans/Be Vietnam Pro/JetBrains Mono, Material Symbols) cho mọi trang hiện có, giữ nguyên logic/API/state.

**Architecture:** Tiến hóa tại chỗ trên React/CSS hiện có — đổi giá trị token trong `src/index.css` (giữ tên biến), nạp thêm font qua `index.html`, thêm component `Icon` bọc Material Symbols và thay icon Lucide dần theo từng cụm trang, viết lại CSS theo trang sang bề mặt MD3 sáng. Không thêm Tailwind, không đổi `src/api/client.ts` về hành vi, không đổi backend.

**Tech Stack:** React 19 + TypeScript + Vite, CSS thuần (`src/index.css` + `src/styles/*.css`), Google Fonts (Plus Jakarta Sans, Be Vietnam Pro, JetBrains Mono, Material Symbols Outlined), kiểm chứng bằng `npx tsc -b`, `npm run lint`, `npm run build` và chụp màn hình đối chiếu Stitch.

**Spec:** `docs/superpowers/specs/2026-12-10-stitch-restyle-design.md`

## Global Constraints

- Cách 1 đã chốt: restyle toàn bộ, giữ logic — không Tailwind, không dựng màn hình chưa có backend (thi thật, thư viện ghi hình, AI, PLANS, cổng phụ huynh, lobby, hybrid/breakout), không đổi backend/API.
- Palette Stitch (light): nền `#FAF8FF`, chữ `#1A1B23`, chữ phụ `#434655`, outline `#747686`/`#C4C5D7`, primary `#0037B0` + container `#1D4ED8`, secondary container `#FEA619`, accent `#F59E0B`, success `#15803D`/`#DCFCE7`, warning `#B45309`/`#FEF3C7`, error `#BA1A1A`/`#FFDAD6`. Giá trị `--primary` dùng cho nút bấm phải kiểm chứng từ computed style của nút primary trên màn hình Stitch tương ứng trước khi chốt.
- Font: heading Plus Jakarta Sans (600–700), thân Be Vietnam Pro, số liệu/mono JetBrains Mono.
- Icon: Material Symbols Outlined qua component `Icon` (Task 1); cuối đợt không còn import `lucide-react` trong `src/` và gỡ dependency khỏi `package.json`.
- Baseline hiện tại đỏ `tsc` (wiring sót ở worktree): Task 0 sửa tối thiểu để xanh; mọi task sau giữ xanh, số warning lint không tăng so với baseline đo ở Task 0.
- Cơ chế tương tác giữ nguyên: modal là modal (focus trap ở lại), tab phòng học giữ nguyên cơ chế, routing theo state giữ nguyên; chỉ đổi bố cục thị giác, màu, font, icon.
- Không bịa số liệu mới: thẻ gói sidebar và thanh hạn mức Library chỉ dùng dữ liệu thật đã tải; không gọi `fetchOrgSubscription` (backend chưa có endpoint).

## Review Focus

- Font Material Symbols tải chậm/lỗi sẽ hiện chữ ligature thô (ví dụ chữ "notifications") thay icon — kiểm tra bằng screenshot sau Task 1 và ở Task 8; chấp nhận được khi font đã load, không được để chữ thô khi đã load xong.
- Classroom đổi nền tối → sáng dễ vỡ tương phản/overflow ở màn hình hẹp và trên canvas bảng trắng — Task 4 chụp desktop + mobile hẹp.
- Thay icon sót import Lucide hoặc sai tên ligature khiến icon trống — Task 8 grep `lucide-react` trong `src/` phải bằng 0 và build xanh.
- Các đường role ít đi qua (sinh viên/phụ huynh/admin trong Dashboard, modal tài khoản/consent của Topbar) dễ vỡ khi sửa shell — Task 8 chụp đủ 4 tài khoản seed.
- Wiring baseline (HelpModal, ExamsPage, bỏ org-switcher) làm hỏng điều hướng/active state — Task 0 click qua mọi mục sidebar và chụp trang `exams`.

---

### Task 0: Chụp tham chiếu Stitch + sửa baseline wiring

**Files:**
- Create: `docs/stitch-reference/` (ảnh chụp các màn hình Stitch tương ứng, đặt tên theo trang đích: `auth.png`, `dashboard-teacher.png`, `classroom.png`, `assignments.png`, `library.png`, `schedule.png`, `admin-org.png`, `design-system.png`)
- Modify: `src/App.tsx` (state `helpOpen`, truyền `onOpenHelp`, render `HelpModal`, render `ExamsPage` khi `page === 'exams'`)
- Modify: `src/components/Sidebar.tsx` (bỏ org-switcher dropdown: bỏ prop `organizations`/`activeOrganizationId`/`onSelectOrganization` và state `orgMenuOpen` kèm effect/ref phục vụ nó; hiển thị `organizationName` dạng tĩnh)

**Interfaces:**
- Consumes: `HelpModal({ open, currentRole, onClose })` hiện có ở `src/components/HelpModal.tsx:41-49`; `ExamsPage({ user, classes, onReloadData, onNotify })` ở `src/pages/ExamsPage.tsx:14`.
- Produces: `tsc` xanh làm mốc baseline cho các task sau; thư mục `docs/stitch-reference/` làm fixture đối chiếu.

- [ ] **Step 1: Đo baseline đỏ hiện tại**

Run: `npx tsc -b`
Expected: FAIL với `TS2741` ở `src/App.tsx:402` (thiếu prop `onOpenHelp`). Ghi số warning của `npm run lint` vào ledger làm mốc không tăng.

- [ ] **Step 2: Chụp fixture tham chiếu từ Stitch**

Dùng tab Stitch đang mở (đã đăng nhập): với mỗi màn hình tương ứng (Design System, Đăng nhập/Chọn tổ chức, Không gian LMS, Phòng học trực tuyến & Bảng trắng, Bài tập/Kiểm tra/Chấm điểm, Kho học liệu & Ngân hàng câu hỏi, Quản trị Tổ chức & Hồ sơ Consent), đưa màn hình vào viewport (click node/zoom, dùng phím `+`/`-` trên canvas nếu cần), chụp bằng browser screenshot, lưu file vào `docs/stitch-reference/` đúng tên ở Files.

- [ ] **Step 3: Nối baseline wiring**

- `App.tsx`: thêm `const [helpOpen, setHelpOpen] = useState(false)` cạnh các state UI hiện có; truyền `onOpenHelp={() => setHelpOpen(true)}` vào `<Sidebar>` (điểm gọi ở `src/App.tsx:402`); render `<HelpModal open={helpOpen} currentRole={session.user.role} onClose={() => setHelpOpen(false)} />` cạnh các modal toàn cục hiện có; thêm khối render `{page === 'exams' && (<ExamsPage user={session.user} classes={classes} onReloadData={reloadData} onNotify={notify} />)}` theo đúng mẫu các khối page khác (~dòng 441–527). Import `HelpModal`, `ExamsPage` nếu chưa có.
- `Sidebar.tsx`: xoá props `organizations`, `activeOrganizationId`, `onSelectOrganization` khỏi chữ ký và toàn bộ UI dropdown org (`orgMenuOpen`, effect đóng khi click ngoài/Escape, `orgWrapRef`, nút `workspace-pill-btn` và menu ở ~dòng 236–285); thay bằng khối tĩnh hiển thị `organizationName` dưới thương hiệu. Giữ nguyên các prop còn lại.

- [ ] **Step 4: Verify**

Run: `npx tsc -b` và `npm run lint`
Expected: tsc PASS; lint exit 0 và số warning không lớn hơn mốc Step 1. Mở app (dev server), click mục Trợ giúp trong sidebar thấy HelpModal, click "Thi trực tuyến" thấy ExamsPage placeholder (không còn trang trắng).

- [ ] **Step 5: Commit**

```bash
git add docs/stitch-reference src/App.tsx src/components/Sidebar.tsx
git commit -m "fix: wire help modal and exams placeholder, capture Stitch references"
```

### Task 1: Nền tảng design token + font + component Icon

**Files:**
- Modify: `index.html` (thêm Plus Jakarta Sans 600;700, JetBrains Mono 400;500;700 và Material Symbols Outlined vào link Google Fonts hiện có)
- Modify: `src/index.css` (đổi giá trị `:root` sang palette Stitch, thêm `--font-display`, `--success`, `--success-soft`, `--warning`, `--warning-soft`; thêm class `.material-symbols-outlined` với font-variation-settings mặc định, `line-height: 1`, `vertical-align: middle`, `user-select: none`)
- Create: `src/components/Icon.tsx`

**Interfaces:**
- Produces: `Icon({ name, size = 20, className, style }: { name: string; size?: number; className?: string; style?: CSSProperties })` render `<span className={material-symbols-outlined + className} style={{ fontSize: size, ...style }} aria-hidden="true">{name}</span>`.
- Giữ nguyên tên các biến token cũ (`--paper`, `--ink`, `--muted`, `--line`, `--line-strong`, `--primary`, `--primary-dark`, `--primary-soft`, `--lime`, `--lime-dark`, `--coral`, `--coral-soft`, `--amber`, `--amber-dark`, `--amber-soft`, `--blue`, `--blue-soft`, `--purple`, `--purple-soft`, `--shadow-sm/md/lg`, `--radius-*`) để các CSS chưa chuyển vẫn chạy; chỉ đổi giá trị sang palette Stitch (ghi chú trong comment cạnh từng token nguồn gốc MD3 nào).

- [ ] **Step 1: Kiểm chứng giá trị primary từ màn hình Stitch**

Trong một frame Stitch (ví dụ LMS), đọc computed `backgroundColor` của nút primary đầu tiên (nút tạo buổi học/tải lên) qua browser evaluate; ghi giá trị đó vào ledger và chọn nó cho `--primary` (dự kiến một trong `#0037B0`/`#1D4ED8` từ tailwind config).

- [ ] **Step 2: Đổi token và font**

Sửa `index.html` và `:root` như Interfaces; `--primary-dark` lấy bản đậm hơn `--primary` một bậc dùng cho hover (ghi rõ là suy ra từ primary đã kiểm chứng, không có trong config Stitch).

- [ ] **Step 3: Thêm component Icon + verify**

Tạo `src/components/Icon.tsx` đúng chữ ký Interfaces. Chạy tạm một trang bất kỳ qua dev server và chụp màn hình kiểm tra font Material Symbols load (icon thử bằng cách dùng tạm `<Icon name="notifications" />` ở Topbar ở Task 2 — task này chỉ cần trang hiện tại không vỡ).

Run: `npx tsc -b`, `npm run build`
Expected: PASS; giao diện cũ chuyển palette mới nhưng bố cục chưa đổi (đúng kỳ vọng bước nền tảng).

- [ ] **Step 4: Commit**

```bash
git add index.html src/index.css src/components/Icon.tsx
git commit -m "feat: adopt Stitch design tokens, fonts and Material Symbols icon"
```

### Task 2: Shell — Sidebar, Topbar, ui.tsx

**Files:**
- Modify: `src/components/Sidebar.tsx`, `src/components/Topbar.tsx`, `src/components/ui.tsx`
- Modify: `src/styles/shell.css` (sidebar/topbar/button/badge/modal/avatar/toast + panel thông báo của Topbar)

**Interfaces:**
- Consumes: `Icon` (Task 1); props của Sidebar/Topbar như sau Task 0 (không thêm prop mới).
- Produces: shell đúng mẫu Stitch — khối thương hiệu (ô icon `school` nền primary + "EduRoom" + tên tổ chức tĩnh), mục nav hàng icon+lặp pill khi active (nền primary container, chữ on-primary-container), thẻ dưới cùng dùng dữ liệu thật có sẵn từ props (`classCount`, `fileCount`, `weekCompleted/weekTotal`), topbar tìm kiếm pill, chuông tin nhắn + chuông thông báo (`BellRing` → `Icon name="notifications"`, badge error), chip người dùng giữ nguyên cơ chế mở AccountModal.

- [ ] **Step 1: Đối chiếu fixture**

Mở `docs/stitch-reference/dashboard-teacher.png`: ghi lại vào ledger: bề rộng sidebar, dạng pill mục active, vị trí thẻ gói, dạng ô tìm kiếm và chip người dùng.

- [ ] **Step 2: Restyle Sidebar**

Thay icon Lucide bằng `Icon` với tên Material tương ứng (bảng ánh xạ tra từ fixture: lịch `calendar_month`, bài tập `assignment`, thi `quiz`, thư viện `folder_open`/theo fixture, tin nhắn `chat_bubble`, trợ giúp `help`, đăng xuất `logout`, tạo lớp `add`...). Không đổi logic chọn trang/badge nào. Thẻ dưới cùng: giữ 2 thẻ hiện có (tiến độ tuần, kho tài liệu) nhưng tính dung lượng từ `fileCount` dạng số tệp thật thay phần trăm bịa nếu đang có.

- [ ] **Step 3: Restyle Topbar + ui.tsx**

Topbar: icon `Icon` cho menu/search/chuông/đăng xuất; AccountModal (đổi mật khẩu + consent toàn cục) giữ logic, chỉ đổi màu/font qua `shell.css`. `ui.tsx`: `Avatar` giữ nguyên hành vi; `Toast` đổi sang bề mặt inverse (`#2E3039`) chữ trắng theo MD3 nếu fixture cho thấy; không đổi props nào của `ui.tsx`.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS. Chụp Dashboard giáo viên/học sinh/admin ở desktop và một cỡ hẹp; đối chiếu fixture: sidebar sáng, pill active đúng mẫu, topbar đúng mẫu. Click qua từng mục sidebar + mở AccountModal + panel thông báo thấy hoạt động như trước.

- [ ] **Step 5: Commit**

```bash
git add src/components/Sidebar.tsx src/components/Topbar.tsx src/components/ui.tsx src/styles/shell.css
git commit -m "feat: restyle app shell to Stitch sidebar and topbar"
```

### Task 3: Auth + Dashboard + Classes

**Files:**
- Modify: `src/pages/AuthPage.tsx`, `src/pages/Dashboard.tsx`, `src/pages/ClassesPage.tsx`, `src/components/ClassCard.tsx`, `src/components/ClassDetailModal.tsx`, `src/components/CreateClassModal.tsx`, `src/components/UpcomingHero.tsx`
- Modify: `src/styles/auth.css`, `src/styles/dashboard.css`, một phần `src/styles/pages.css` (lưới lớp)

**Interfaces:**
- Consumes: `Icon`, token Task 1.
- Produces: `md3GradientFor(seed: string): string` export từ `src/components/ClassCard.tsx` — trả một gradient trong bộ preset MD3 chọn theo hash đơn giản của `seed` (tổng mã ký tự mod số preset); `ClassCard`, `ClassDetailModal`, `UpcomingHero` dùng hàm này thay vì hex `gradient` từ backend. Các preset đặt trong chính `ClassCard.tsx`.

- [ ] **Step 1: Đối chiếu fixture**

Mở ảnh `auth.png` (Đăng nhập/Chọn tổ chức & Xác minh Consent) và `dashboard-teacher.png`: ghi ledger bố cục auth (chia cột/tĩnh đúng chụp), hàng thẻ thống kê, thẻ lớp.

- [ ] **Step 2: Restyle Auth**

Đổi icon Lucide sang `Icon` (mail `mail`, lock `lock`, user `person`, calendar `calendar_month` cho ô ngày sinh...). Bố cục giữ nguyên 4 chế độ và các trường (kể cả ngày sinh P0); chỉ đổi màu/font/bo góc theo shell MD3 trong `auth.css`.

- [ ] **Step 3: Restyle Dashboard/Classes**

Heading dùng `var(--font-display)`; thẻ thống kê và thẻ lớp sang bề mặt trắng viền outline-variant; chip trạng thái dùng màu ngữ nghĩa (LIVE error-container, sắp diễn ra warning-container, xong success-container); thanh tiến độ dùng `--primary`. `md3GradientFor` áp dụng cho bìa thẻ lớp ở cả 3 component dùng gradient; giữ nguyên dữ liệu/hành vi click mở lớp.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS. Chụp Auth (trang đăng nhập + form đăng ký học sinh), Dashboard 3 role, ClassesPage; so với fixture auth/LMS. Đăng ký thử học sinh có ngày sinh qua UI vẫn chạy (backend thật).

- [ ] **Step 5: Commit**

```bash
git add src/pages/AuthPage.tsx src/pages/Dashboard.tsx src/pages/ClassesPage.tsx src/components/ClassCard.tsx src/components/ClassDetailModal.tsx src/components/CreateClassModal.tsx src/components/UpcomingHero.tsx src/styles/auth.css src/styles/dashboard.css src/styles/pages.css
git commit -m "feat: restyle auth, dashboard and class pages to Stitch"
```

### Task 4: Classroom nền sáng

**Files:**
- Modify: `src/pages/Classroom.tsx` (icon sang `Icon`; đổi nhãn tab chứa poll thành "Bình chọn"; chip ghi hình chỉ hiện khi `recording` và không kèm đồng hồ)
- Modify: `src/styles/classroom.css` (chuyển toàn bộ nền tối sang MD3 sáng: nền trang `light-surface`, panel trắng, viền outline-variant, thanh điều khiển pill trắng nổi, cột công cụ trái, panel phải tab)

**Interfaces:**
- Consumes: `Icon`, token Task 1; cơ chế polling/`fetchSessionState`/join-leave/consent/poll giữ nguyên không sửa dòng nghiệp vụ nào ngoài icon và nhãn tab.

- [ ] **Step 1: Đối chiếu fixture**

Mở `classroom.png` (Phòng học trực tuyến & Bảng trắng): ghi ledger thứ tự khối topbar trái→phải, cột công cụ, thanh điều khiển, tab phải.

- [ ] **Step 2: Sửa Classroom.tsx tối thiểu**

Thay mọi import lucide bằng `Icon` (tên Material: mic `mic`, mic tắt `mic_off`, camera `videocam`, chia sẻ `present_to_all`, giơ tay `back_hand`, chat `chat_bubble`, rời lớp `call_end`... tra theo fixture); đổi nhãn tab tasks/poll sang "Bình chọn"; chip ghi hình trong topbar phòng học: chỉ render khi trạng thái buổi có ghi hình, nội dung "Đang ghi hình" (không thêm bộ đếm thời gian giả). Không thêm tool mới (không nút text/flare chết).

- [ ] **Step 3: Viết lại màu trong classroom.css**

Thay toàn bộ màu nền tối bằng token MD3 sáng theo fixture, giữ nguyên tên class và cấu trúc layout hiện có (kích thước, lưới, responsive trong file) để không vỡ logic hiển thị; vùng canvas bảng trắng dùng nền trắng với lưới chấm nhạt như Stitch.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS. Vào một buổi LIVE bằng tài khoản seed: chụp desktop và chiều rộng hẹp; đối chiếu fixture; thử join/leave, bật/tắt mic/giơ tay, gửi chat, tạo poll, vẽ bảng trắng + undo/redo, kết thúc buổi — mọi hành vi như trước.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Classroom.tsx src/styles/classroom.css
git commit -m "feat: restyle classroom to Stitch light theme"
```

### Task 5: Schedule + Assignments + ExamsPage

**Files:**
- Modify: `src/pages/SchedulePage.tsx`, `src/pages/AssignmentsPage.tsx`, `src/pages/ExamsPage.tsx`
- Modify: `src/styles/pages.css` (phần lịch tuần + bài tập)

**Interfaces:**
- Consumes: `Icon`, token; cơ chế modal chi tiết buổi/bài nộp giữ nguyên.

- [ ] **Step 1: Đối chiếu fixture**

Mở `assignments.png` (Bài tập, Kiểm tra & Chấm điểm) và đối chiếu khối schedule trong `dashboard-teacher.png`: ghi ledger chip trạng thái bài nộp, hàng người nộp, panel/modal chấm điểm.

- [ ] **Step 2: Restyle ba trang**

Thay icon Lucide bằng `Icon`; lưới lịch tuần sang bề mặt MD3 (cột ngày, chip trạng thái buổi); danh sách bài tập/bài nộp dùng chip ngữ nghĩa (chờ chấm warning-container, đã chấm success-container, đã công bố primary-container); modal chi tiết/chấm điểm giữ nguyên luồng nhưng bề mặt dialog MD3. `ExamsPage`: chỉ restyle panel placeholder hiện có (icon `quiz`, font heading), không thêm nội dung thi mới.

- [ ] **Step 3: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS. Chụp Schedule (giáo viên + học sinh), Assignments (giáo viên chấm + học sinh nộp), ExamsPage; thử tạo buổi (kể cả lỗi trùng lịch), nộp bài, chấm + công bố điểm như trước.

- [ ] **Step 4: Commit**

```bash
git add src/pages/SchedulePage.tsx src/pages/AssignmentsPage.tsx src/pages/ExamsPage.tsx src/styles/pages.css
git commit -m "feat: restyle schedule, assignments and exams placeholder"
```

### Task 6: Library + Messages

**Files:**
- Modify: `src/pages/LibraryPage.tsx`, `src/pages/MessagesPage.tsx`
- Modify: `src/styles/pages.css` (phần thư viện + chat)

**Interfaces:**
- Consumes: dữ liệu tài liệu thật từ API (`sizeBytes` có trong DTO tài liệu); breadcrumb thư mục ánh xạ từ bộ lọc loại tệp hiện có của trang.

- [ ] **Step 1: Đối chiếu fixture**

Mở `library.png` (Kho học liệu / SCR-21 Cloud Drive) và ghi ledger: breadcrumb, hàng tệp, thanh hạn mức.

- [ ] **Step 2: Restyle Library**

Bố cục theo mẫu Cloud Drive: thanh đường dẫn thư mục phía trên lưới/danh sách tệp, nút tải lên primary, hàng tệp có icon loại tệp Material (`picture_as_pdf`, `folder_open`, `description`, `slideshow`, `image`, `play_circle`...). Thanh hạn mức tính từ tổng `sizeBytes` thật của danh sách đang tải (hiển thị "N tệp • tổng dung lượng"), bỏ công thức `fileCount*8`. Giữ nguyên thêm/xóa tài liệu metadata như hiện tại.

- [ ] **Step 3: Restyle Messages**

Danh sách hội thoại + bong bóng chat theo MD3 (bong bóng của mình primary-container, của người.surface-container), ô nhập pill; giữ nguyên fetch/gửi tin và hành vi đã đọc hiện có.

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS. Chụp Library và Messages ở desktop + hẹp; thử thêm/xóa tài liệu, gửi tin nhắn như trước.

- [ ] **Step 5: Commit**

```bash
git add src/pages/LibraryPage.tsx src/pages/MessagesPage.tsx src/styles/pages.css
git commit -m "feat: restyle library and messages to Stitch"
```

### Task 7: AdminPage + HelpModal + gỡ lucide-react

**Files:**
- Modify: `src/pages/AdminPage.tsx`, `src/components/HelpModal.tsx`
- Modify: `src/styles/admin.css` (bỏ theme Indigo riêng, chuyển toàn bộ sang MD3 sáng dùng chung token)
- Modify: `package.json` (+ `package-lock.json` qua `npm uninstall lucide-react`) — chỉ sau khi grep xác nhận 0 import

**Interfaces:**
- Consumes: `Icon`, token; toàn bộ API admin hiện có giữ nguyên.

- [ ] **Step 1: Đối chiếu fixture**

Mở `admin-org.png` (Quản trị Tổ chức & Hồ sơ Consent): ghi ledger thẻ KPI, chip trạng thái thành viên, bảng audit.

- [ ] **Step 2: Restyle Admin + Help**

Thay icon Lucide bằng `Icon` trong AdminPage; viết lại màu `admin.css` sang MD3 (bỏ nền Indigo/Slate riêng, dùng chung token với shell). HelpModal: chỉ đổi màu/font trong `shell.css` (class `.help-modal`), không đổi nội dung.

- [ ] **Step 3: Quét sạch lucide**

Run: grep `lucide-react` trong `src/`
Expected: 0 kết quả. Khi đó chạy `npm uninstall lucide-react`, rồi `npx tsc -b` + `npm run build`.
Expected: PASS (build không còn icon SVG thư viện).

- [ ] **Step 4: Verify**

Run: `npx tsc -b`, `npm run lint`
Expected: PASS, số warning không tăng so với mốc Task 0. Chụp AdminPage đủ 4 tab bằng tài khoản admin seed; thử khóa/mở thành viên, tạo khóa học, xem audit, xuất CSV như trước.

- [ ] **Step 5: Commit**

```bash
git add src/pages/AdminPage.tsx src/components/HelpModal.tsx src/styles/admin.css src/styles/shell.css package.json package-lock.json
git commit -m "feat: restyle admin to Stitch theme and drop lucide-react"
```

### Task 8: Responsive sweep + kiểm chứng cuối + README

**Files:**
- Modify: `src/styles/responsive.css` (chỉ phần màu/font/icon chịu ảnh hưởng token mới; giữ breakpoint và cơ chế drawer hiện có)
- Modify: `README.md` (đoạn công nghệ/phạm vi frontend: font Plus Jakarta Sans, Material Symbols, theme MD3 theo Stitch)

**Interfaces:**
- Consumes: toàn bộ task trước.

- [ ] **Step 1: Quét responsive**

Chạy app ở desktop và chiều rộng mobile (viewport hẹp qua browser), chụp từng trang: sidebar thành drawer, lưới 1 cột, Classroom co gọn, modal vừa màn hình. Sửa trực tiếp các điểm tràn/vỡ trong `responsive.css` (không đổi breakpoint).

- [ ] **Step 2: Kiểm chứng đủ role**

Đăng nhập lần lượt bằng tài khoản seed: giáo viên (`chung@eduroom.vn`), học sinh (`student01@eduroom.vn`), admin (`admin@eduroom.vn`), phụ huynh (`parent.minh@eduroom.vn`); chụp Dashboard + điều hướng chính của từng role, đảm bảo không vỡ layout và chữ ligature icon đã render đúng hình (không hiện chữ thô).

- [ ] **Step 3: Chạy kiểm chứng toàn bộ**

Run: `npx tsc -b`, `npm run lint`, `npm run build`, và `.\mvnw.cmd test` trong `backend/` (backend không đổi, chỉ xác nhận không regression ngoài ý muốn).
Expected: tất cả PASS; lint exit 0 với số warning không tăng so với mốc Task 0.

- [ ] **Step 4: Cập nhật README + commit**

Sửa đoạn frontend trong `README.md` (font/icon/theme). Commit:

```bash
git add src/styles/responsive.css README.md
git commit -m "docs: note Stitch design system in README"
```

---

## Tự rà soát plan theo spec

- **Spec coverage:** Mục tiêu 1 (token/font/icon toàn cục) → Task 1; Mục tiêu 2 (bố cục từng trang) → Task 2–7 theo bảng ánh xạ; baseline wiring (quyết định bổ sung 2) → Task 0; ngầm định gradient (quyết định 5) → Task 3 `md3GradientFor`; Classroom không nút chết (quyết định 6) → Task 4; số liệu thật không bịa (quyết định 4) → Task 2/6; responsive → Task 8; kiểm chứng bằng mắt → fixture Task 0 + chụp ở từng task và Task 8.
- **Chữ ký nhất quán:** `Icon({name,size,className,style})` định nghĩa ở Task 1 và dùng thống nhất các task sau; `md3GradientFor(seed)` định nghĩa Task 3; không có tên hàm/biến nào đổi nghĩa giữa các task.
- **Review Focus:** ligature icon → Task 1/8 chụp kiểm tra; Classroom sáng vỡ layout → Task 4 chụp hẹp; sót lucide → Task 7 grep + gỡ dependency; đường role ít đi qua → Task 8 chụp 4 role; wiring baseline hỏng điều hướng → Task 0 click-through.
- **Tỷ lệ:** plan dài hơn spec vì có 9 task theo cụm trang, mỗi bước là một lệnh kiểm chứng được; không viết thân code mẫu ngoài chữ ký interface.
