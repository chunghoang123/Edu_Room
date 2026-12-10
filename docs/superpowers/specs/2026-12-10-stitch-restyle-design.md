# Thiết kế: Làm lại giao diện theo Stitch (restyle toàn bộ, giữ logic)

- Ngày: 10/12/2026
- Trạng thái: Chờ duyệt sau builder-check
- Phạm vi đã chốt với người dùng: **Cách 1 — Restyle toàn bộ, giữ logic** (thay lớp giao diện theo Stitch cho các trang hiện có; không chuyển sang Tailwind; không dựng màn hình chưa có backend).
- Nguồn thiết kế: project Stitch "Thiết Kế Giao Diện Dự Án" (33 màn hình + Design System, đọc qua Browser trong app), đối chiếu code hiện tại trong `Edu_Room/src/`.

## Mục đích và vì sao

Giao diện hiện tại dùng palette riêng (xanh ngọc `#0E7C66` + lime `#C9F26B`, nền tối cho phòng học, icon Lucide, CSS thuần theo trang trong `src/styles/*.css`, token trong `src/index.css:1-42`). Project Stitch đã có sẵn một hệ thiết kế hoàn chỉnh cho chính EduRoom (cùng tên sản phẩm, cùng nghiệp vụ SRS, gồm cả màn hình Design System và các màn hình theo vai trò). Làm lại giao diện theo Stitch để sản phẩm có một diện mạo thống nhất, chuyên nghiệp và bám đúng thiết kế đã duyệt, thay vì giữ phong cách tự phát hiện tại.

## Mục tiêu

1. Áp design system Stitch (màu MD3, font, icon, bo góc, bóng đổ, nút/pill/button) cho **toàn bộ** frontend hiện có: Auth, Dashboard (3 role), Classes, Classroom, Schedule, Assignments, Library, Messages, AdminPage, và các component dùng chung (Sidebar, Topbar, modal, thẻ lớp, toast...).
2. Sắp xếp lại bố cục từng trang theo màn hình Stitch tương ứng (sidebar/topbar/chip/thẻ theo mẫu Stitch), trong phạm vi nội dung/dữ liệu thật của trang đó.
3. Giữ nguyên toàn bộ logic: API client, state routing, auth/refresh, realtime polling, phân quyền theo role, responsive hiện có. Không đổi backend, không đổi hợp đồng dữ liệu.

## Ngoài phạm vi (non-goals)

- Không đưa Tailwind vào dự án (giữ CSS thuần + design token như hiện tại); không chuyển nguyên HTML Stitch vào React.
- Không dựng trang mới cho các màn hình Stitch chưa có backend: làm bài kiểm tra (exam taking), Thư viện ghi hình SCR-19, Báo cáo & Trợ lý AI, Gói PLANS/quản trị hệ thống, Cổng phụ huynh + Liên kết phụ huynh SCR-07, Phòng chờ SCR-13, Hybrid/Breakout, các bản Mobile riêng (chỉ làm responsive từ bản desktop).
- Không đổi backend, database, API; không đổi thư viện ngoài việc thay icon/font ở frontend.

## Hệ thiết kế Stitch đã trích từ màn hình thật

Trích trực tiếp từ tailwind config và computed style của các màn hình Stitch đã load:

| Hạng mục | Giá trị Stitch | Hiện tại (`src/index.css`) |
|---|---|---|
| Nền ứng dụng | `#FAF8FF` (light-background/surface) | `--paper #F4F5EF` |
| Bề mặt thẻ | trắng `#FFFFFF`, container thấp `#F3F2FE`, container `#EDEDF9`, cao `#E8E7F3` | `--card #FFFFFF`, nền giấy |
| Chữ chính | `#1A1B23` (on-background/on-surface) | `--ink #14211C` |
| Chữ phụ | `#434655` (on-surface-variant), outline `#747686`, outline-variant `#C4C5D7` | `--muted #5F6F65`, `--line #E1E6DE` |
| Primary | `#0037B0`, container `#1D4ED8`, on-container `#CAD3FF` | `--primary #0E7C66` |
| Accent/secondary | `#FEA619` (container), accent `#F59E0B` | `--lime #C9F26B`, `--amber #E9A53A` |
| Ngữ nghĩa | success `#15803D`/`#DCFCE7`, warning `#B45309`/`#FEF3C7`, error `#BA1A1A`/`#FFDAD6` | coral `#CF4633` dùng chung |
| Font heading | Plus Jakarta Sans 600 | Be Vietnam Pro (mọi cỡ) |
| Font thân | Be Vietnam Pro 400/500/600/700 | Be Vietnam Pro (giữ nguyên) |
| Font số/mono | JetBrains Mono | `--mono` hệ thống |
| Icon | Material Symbols Outlined (ligature) | lucide-react SVG |
| Bo góc | pill cho nút/chip trạng thái (vd chip ghi hình `border-radius: 9999px`, nền `#FFDAD6`, chữ `#93000A`) | radius 12–34px theo token |

Mẫu bố cục dùng chung trên các màn hình desktop Stitch (đã đọc nội dung từng màn hình):

- **Sidebar trái:** ô icon trường trong khối primary + "EduRoom" + tên tổ chức nhỏ; ô tìm kiếm đưa lên topbar; mục điều hướng dạng hàng icon+chữ, mục đang chọn nổi bật; dưới cùng là thẻ gói sử dụng (số lớp, dung lượng + thanh tiến độ) và có màn hình thêm thẻ cổng Consent AI.
- **Topbar:** ô tìm kiếm dạng pill có icon, nút chuông có badge số, chip người dùng (avatar chữ cái + họ tên + vai trò).
- **Trang LMS (giáo viên):** tiêu đề + mô tả ngày/thứ, hàng thẻ thống kê (buổi sắp diễn ra, bài nộp cần chấm, tỷ lệ consent), lưới thẻ lớp có chip trạng thái (Đang diễn ra/Ngày mai), nút hành động chính màu primary.
- **Phòng học:** thanh trên gồm tiêu đề buổi + chip "Đang ghi hình • thời gian" (nền đỏ nhạt) + chip Consent `verified_user` + nút Lưu EDB/Kết thúc; cột công cụ dọc bên trái (con trỏ, bút, highlight, chữ, hình, flare, tẩy, undo/redo); sân khấu bảng trắng ở giữa; thanh điều khiển dưới (mic, videocam, chia sẻ màn hình, giơ tay); panel phải theo tab Chat/Bình chọn/Thành viên với danh sách "Trên sân khấu" và trạng thái mic/giơ tay. Nền sáng toàn màn hình (không phải nền tối như bản hiện tại).
- **Bài tập/Chấm điểm:** danh sách bài nộp dạng thẻ/hàng có avatar, trạng thái chấm, điểm; panel chi tiết bài làm bên cạnh.
- **Kho học liệu:** breadcrumb thư mục, nút tải lên primary, danh sách tệp theo hàng (icon loại tệp + tên + dung lượng), thanh hạn mức lưu trữ.
- **Admin:** bảng dữ liệu (thành viên, khóa học, audit) với chip trạng thái màu ngữ nghĩa; màn hình hệ thống có 3 thẻ KPI trên cùng.

## Ánh xạ trang hiện có → màn hình Stitch tham chiếu

| Trang hiện tại | Màn hình Stitch tương ứng | Thay đổi bố cục chính |
|---|---|---|
| `AuthPage` | Đăng nhập, Chọn tổ chức & Xác minh Consent | Restyle card/form MD3, nút primary pill, ô nhập có icon Material; giữ nguyên 4 chế độ login/register/forgot/reset và ô ngày sinh |
| `Dashboard` | Không gian LMS (giáo viên) / Học sinh: Lịch học, Nộp bài & Bản ghi hình (học sinh) | Hàng thẻ thống kê, thẻ lớp chip trạng thái, cột phải việc cần làm/lịch; bỏ theme màu theo role, dùng một theme MD3 |
| `ClassesPage` + thẻ lớp | LMS (lưới thẻ lớp) + Quản lý Khóa học, Lớp học & Nhập CSV (phần danh sách) | Thẻ lớp sáng, chip trạng thái ngữ nghĩa, thanh tiến độ theo màu primary |
| `Classroom` | Phòng học trực tuyến & Bảng trắng | Chuyển nền tối → sáng; topbar buổi học + chip ghi hình/consent kiểu Stitch; cột công cụ trái; panel phải tab Chat/Bình chọn/Thành viên; thanh điều khiển dưới dạng pill nổi |
| `SchedulePage` | LMS (lịch) + SCR-18 Điểm danh trực tiếp (phần bảng điểm danh) | Lưới tuần sáng, chip LIVE/sắp diễn ra, bảng điểm danh hàng rõ ràng |
| `AssignmentsPage` | Bài tập, Kiểm tra & Chấm điểm + SCR-22 | Danh sách bài + bài nộp theo hàng/thẻ với chip trạng thái chấm/công bố; form chấm điểm MD3 |
| `LibraryPage` | Kho học liệu & Ngân hàng câu hỏi (phần kho tài liệu) + SCR-21 Cloud Drive | Breadcrumb thư mục, hàng tệp có icon loại, thanh hạn mức; phần ngân hàng câu hỏi không dựng vì chưa có backend |
| `MessagesPage` | (Không có màn hình riêng trong Stitch) | Chỉ áp design system: bong bóng chat, danh sách hội thoại, ô nhập pill |
| `AdminPage` | Quản trị Tổ chức & Hồ sơ Consent + SCR-34 Nhật ký Kiểm toán (phần audit) | KPI cards, bảng thành viên/khóa học, chip trạng thái; không dựng phần PLANS hệ thống |
| `Sidebar`/`Topbar`/modal/toast | Mẫu shell dùng chung ở mọi màn hình desktop | Sidebar có khối thương hiệu tổ chức + thẻ gói/consent; topbar search pill; chuông thông báo badge đỏ; dialog MD3 bo góc lớn |
| Mobile/responsive | Các bản Mobile trong Stitch (tham chiếu phong cách) | Giữ cơ chế responsive hiện có (drawer sidebar, lưới 1 cột), chỉ thay màu/font/icon |

## Cách làm đã cân nhắc

- **Đã chọn — Restyle giữ logic:** đổi token trong `src/index.css`, thay font/icon, viết lại CSS theo trang (`src/styles/*.css`) và điều chỉnh markup bố cục trong từng page/component cho khớp màn hình Stitch tương ứng; toàn bộ `src/api/client.ts`, hooks, state và điều hướng giữ nguyên. Thay icon Lucide bằng Material Symbols Outlined (font chữ ligature tải từ Google Fonts) ở toàn bộ các điểm đã dùng icon.
- Loại — Chuyển nguyên HTML/Tailwind của Stitch: giống từng pixel nhưng phải thêm Tailwind vào dự án CSS thuần và thay dữ liệu mẫu bằng API cho từng màn hình; rủi ro vỡ logic đã chạy, công vượt phạm vi đợt này.
- Loại — Dựng cả 33 màn hình: phần lớn màn hình mới chưa có backend sẽ là UI tĩnh, không tạo giá trị sử dụng thật trong đợt này.

## Ràng buộc kỹ thuật

- Frontend hiện tại: React 19 + TypeScript + Vite, CSS thuần với token trong `src/index.css:1-42`, 7 file CSS theo trang trong `src/styles/`, font Be Vietnam Pro nạp ở `index.html`, icon `lucide-react` (`package.json:13-15`).
- Không thêm thư viện UI; thay đổi dependency duy nhất là bỏ `lucide-react` sau khi thay hết icon (và nạp thêm 2 font Plus Jakarta Sans, JetBrains Mono + Material Symbols Outlined qua Google Fonts trong `index.html`).
- Giữ nguyên responsive breakpoints hiện có (`src/styles/responsive.css`) — đợt này chỉ thay màu/font/icon trong các breakpoint đó.
- Kiểm chứng bằng mắt: chụp màn hình từng trang ở desktop và mobile hẹp, đối chiếu với màn hình Stitch tương ứng; chạy `npm run build` + `npm run lint` + `npx tsc -b` phải xanh (giữ nguyên số warning lint cũ). Lưu ý baseline worktree hiện tại đang đỏ `tsc` do wiring sót từ phần chưa commit (xem quyết định bổ sung 2) — tiêu chí xanh áp dụng sau khi sửa baseline đó.
- Backend không thay đổi nên không chạy lại test backend (chỉ chạy lại ở bước kiểm chứng cuối nếu có file backend bị chạm ngoài ý muốn).

## Quyết định mở để builder tự xử lý

- Tên icon Material Symbols tương ứng cho từng icon Lucide hiện tại (lập bảng ánh xạ khi làm, giữ nguyên ý nghĩa: tìm kiếm, chuông, mic, camera, giơ tay, gửi, tải lên...).
- Chi tiết pixel từng màn hình (đọc lại màn hình Stitch tương ứng ở zoom đọc được ngay trước khi sửa trang đó, không suy đoán).
- Màu nền bìa thẻ lớp: xem quyết định bổ sung 5 (map gradient MD3 ở frontend thay vì dùng hex palette cũ từ backend).
- Phòng học chuyển hẳn sang nền sáng theo Stitch (thay nền tối hiện tại) — kể cả các vùng overlay/panel.

## Quyết định bổ sung sau builder-check (10/12/2026)

Rà soát độc lập đối chiếu code thật nêu 6 điểm. Các quyết định dưới đây là của người viết thiết kế (đều nằm trong phạm vi Cách 1 đã chốt):

1. **Nguồn tham chiếu Stitch:** người thực thi vẫn truy cập được project Stitch qua tab Browser đã đăng nhập trong app. Task đầu của kế hoạch triển khai sẽ chụp màn hình các màn Stitch tương ứng lưu vào `docs/stitch-reference/` làm fixture đối chiếu/QA, để việc restyle từng trang không phải suy đoán.
2. **Baseline worktree:** `npx tsc -b` hiện đỏ vì wiring chưa nối từ phần worktree chưa commit (`Sidebar.tsx:83` bắt `onOpenHelp`, `App.tsx:402` chưa truyền; `HelpModal.tsx` chưa được render; mục "Thi trực tuyến" dẫn tới trang trống vì `App.tsx` chưa render `ExamsPage`). Đợt này sửa baseline tối thiểu trước khi restyle: truyền `onOpenHelp` + render `HelpModal`, render `ExamsPage` hiện có (trang placeholder sẵn) cho page `exams`, và bỏ org-switcher dropdown trong Sidebar (hiển thị tên tổ chức hiện tại dạng tĩnh như Stitch, tránh nút chọn tổ chức không có tác dụng). Không thêm tính năng mới.
3. **Mức độ restructure:** cho phép đổi thứ tự khối/bố cục theo Stitch, nhưng giữ nguyên cơ chế tương tác hiện có — modal chi tiết/chấm bài giữ là modal (restyle thành dialog MD3, giữ focus trap/`useDialogFocus`), điểm danh giữ trong modal chi tiết buổi, 3 tab phòng học giữ nguyên cơ chế (chỉ đổi nhãn tab "tasks" chứa poll thành "Bình chọn" cho khớp Stitch).
4. **Số liệu thành phần theo mẫu Stitch:** không bịa số. Thẻ gói ở Sidebar chỉ hiển thị dữ liệu thật đang có (số lớp từ props; dung lượng nếu tính được từ `sizeBytes` của tài liệu), không gọi `fetchOrgSubscription` vì backend chưa có endpoint subscription. Thanh hạn mức ở Library tính từ tổng `sizeBytes` thật thay công thức giả `fileCount*8`; breadcrumb thư mục giữ ánh xạ theo loại tệp hiện có.
5. **Gradient thẻ lớp:** frontend map màu bìa thẻ sang bộ gradient MD3 theo chỉ số của lớp, không dùng thẳng hex palette cũ từ backend seed (không sửa backend).
6. **Classroom:** chỉ hiển thị công cụ/tab có logic thật (bút/kéo/hình/tẩy/undo/redo... như hiện có); không thêm nút chết theo ảnh Stitch (text, flare); chip ghi hình chỉ hiện khi `recording=true` với nhãn "Đang ghi hình" (không đồng hồ giả vì backend chưa lưu mốc bắt đầu ghi hình).

## Các cách làm đã cân nhắc (phần Approaches theo quy định)

Ba cách ở mục "Cách làm đã cân nhắc": (1) Restyle giữ logic — đã chọn vì đổi toàn bộ diện mạo mà không đánh đổi luồng đã nối API; (2) Chuyển mã Tailwind Stitch — giống nhất nhưng thêm nền Tailwind và rủi ro cao; (3) Dựng cả 33 màn hình — nhiều màn hình chưa backend thành UI tĩnh. Người dùng đã chọn cách (1) khi duyệt phạm vi.
