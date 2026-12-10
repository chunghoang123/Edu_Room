# Tham chiếu Stitch cho đợt restyle

Nguồn: project Stitch "Thiết Kế Giao Diện Dự Án" (33 màn hình + Design System), đọc qua Browser đã đăng nhập ngày 10/12/2026.

- `eduroom_design_system.md` — file design system gốc export từ Stitch (màu MD3 light/dark, typography Plus Jakarta Sans/Be Vietnam Pro/JetBrains Mono, spacing, shape, motion, components). Đây là nguồn chuẩn khi cần giá trị token chính xác.
- `canvas-overview.jpeg` — ảnh toàn cảnh canvas ở zoom 19% cho thấy cách sắp xếp 33 màn hình theo 6 nhóm vai trò.

## Bản đồ màn hình → trang đích trong app

| Màn hình Stitch | Trang đích | Ghi chú bố cục đã trích |
|---|---|---|
| EduRoom - Design System | (toàn cục) | Token trong `eduroom_design_system.md` |
| Đăng nhập, Chọn tổ chức & Xác minh Consent | `AuthPage` | Form đăng nhập/chọn tổ chức, consent người giám hộ |
| Không gian LMS: Lớp học & Lịch học | `Dashboard` (giáo viên), `ClassesPage`, `SchedulePage` | Sidebar có thẻ gói 18/20 lớp + dung lượng; hàng thẻ thống kê (buổi sắp diễn ra, bài chờ chấm, consent %); thẻ lớp có nút "Vào phòng học ngay" |
| Học sinh: Lịch học, Nộp bài & Bản ghi hình | `Dashboard` (học sinh) | Lịch hôm nay, bài tập, bản ghi hình ôn tập |
| Phòng học trực tuyến & Bảng trắng | `Classroom` | Topbar buổi học + chip ghi hình đỏ nhạt + chip Consent + Lưu EDB/Kết thúc; cột công cụ trái; tab phải Chat/Bình chọn/Thành viên; điều khiển dưới |
| Bài tập, Kiểm tra & Chấm điểm (+ SCR-22) | `AssignmentsPage` | Danh sách bài nộp có avatar/trạng thái/điểm; panel chi tiết bài làm bên cạnh |
| Kho học liệu & Ngân hàng câu hỏi (+ SCR-21 Cloud Drive) | `LibraryPage` | Breadcrumb thư mục, nút tải lên, hàng tệp theo loại, hạn mức S3 (phần ngân hàng câu hỏi chưa làm vì chưa có backend) |
| SCR-18 Điểm danh trực tiếp | `SchedulePage` (modal điểm danh) | Bảng học sinh/giờ vào/thời gian/trạng thái + nút chốt |
| SCR-28 Báo cáo Điểm danh | `AdminPage`/Dashboard báo cáo | Bảng chuyên cần + xuất CSV (đã có API báo cáo điểm danh) |
| Quản trị Tổ chức & Hồ sơ Consent (+ SCR-05, SCR-34) | `AdminPage` | Quản lý tổ chức/consent, cấu hình chính sách, nhật ký kiểm toán |
| Quản trị hệ thống PLANS & Giám sát | (chưa dựng — chưa có backend gói) | Tham chiếu phong cách KPI/bảng |
| SCR-11 Trung tâm Thông báo | Chuông thông báo Topbar (đã có từ P0) | Danh sách thông báo in-app/email |
| SCR-25 Tạo & Cấu hình Bài kiểm tra | (chưa dựng — chưa có backend thi) | Tham chiếu form |
| SCR-13 Phòng chờ, SCR-19 Thư viện ghi hình, Báo cáo & AI, Hybrid/Breakout, cổng Phụ huynh, bản Mobile | (chưa dựng) | Tham chiếu phong cách khi có tính năng |

## Token cốt lõi (light, từ design system)

- background/surface `#FAF8FF`, surface-container-low `#F3F2FE`, surface-container `#EDEDF9`, trắng `#FFFFFF`
- on-surface `#1A1B23`, on-surface-variant `#434655`, outline `#747686`, outline-variant `#C4C5D7`
- primary `#0037B0`, primary-container `#1D4ED8`, on-primary-container `#CAD3FF`
- secondary-container `#FEA619`, accent `#F59E0B`
- success `#15803D`/`#DCFCE7`, warning `#B45309`/`#FEF3C7`, error `#BA1A1A`/`#FFDAD6` (on-error-container `#93000A`)
- inverse-surface `#2E3039` (toast/dock tối nếu cần)
- Shape: sm 6, DEFAULT 10 (nút/input), md 12 (card trong), lg 16 (panel), xl 24, pill 9999 (chip/badge/dock)
- Icon: Material Symbols Outlined; heading Plus Jakarta Sans; thân Be Vietnam Pro; số JetBrains Mono với tabular-nums
