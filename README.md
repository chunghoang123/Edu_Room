# EduRoom · UI prototype

Giao diện đầu tiên cho EduRoom, lấy cảm hứng từ cách ClassIn tổ chức không gian dạy học (sidebar, lớp học, việc cần làm, phòng học trực tuyến) nhưng dùng nhận diện và bố cục riêng của EduRoom.

## Công nghệ

- React 19 + TypeScript
- Vite
- CSS thuần với design tokens
- `lucide-react` cho icon

## Chạy local

```bash
cd /home/chunghoang/eduroom
npm install
npm run dev
```

Mở `http://localhost:5173`.

Build production:

```bash
npm run build
npm run preview
```

## Các màn hình đã có

- **Tổng quan**: hero lớp sắp diễn ra, thống kê nhanh, danh sách lớp, việc cần làm, lịch hôm nay.
- **Lịch dạy**: lịch tuần 7 ngày, trạng thái live/trực tuyến, chuyển tuần.
- **Lớp học**: lọc theo trạng thái, thẻ lớp, tiến độ, số việc cần làm; bấm vào thẻ lớp để mở chi tiết lớp (tổng quan, bài giảng, học sinh).
- **Bài tập**: thống kê, lọc, bảng bài nộp, tiến độ và trạng thái chấm.
- **Kho tài liệu**: dung lượng, thư mục, tệp tin, tìm kiếm.
- **Tin nhắn**: danh sách hội thoại, khung chat, gửi tin nhắn.
- **Phòng học trực tuyến**: bảng trắng, slide bài giảng, video giáo viên, danh sách học sinh, chat, khảo sát, điều khiển mic/camera/giơ tay/ghi hình.

## Backend

Thư mục `backend/` chứa REST API Spring Boot 4.2 (Java 21) xây dựng theo SRS:

```bash
cd backend
./mvnw spring-boot:run        # cổng 8080, H2 + dữ liệu mẫu (profile dev)
./mvnw test                   # kiểm thử tự động
docker compose up --build     # PostgreSQL + backend (profile prod)
```

- Frontend proxy `/api` tới `http://localhost:8080`. Nếu cổng 8080 trên máy đã bận, chạy backend bằng `SERVER_PORT=18080 ./mvnw spring-boot:run` và frontend bằng `VITE_API_PROXY_TARGET=http://localhost:18080 npm run dev`.
- Tài khoản mẫu dev: `chung@eduroom.vn / Teacher123!` (giáo viên) — xem thêm trong `backend/README.md`.
- Swagger UI: `http://localhost:8080/swagger-ui.html` khi backend đang chạy.

## Ghi chú

- Backend MVP đã có (xem mục Backend ở trên). Giao diện đã nối API thật cho danh sách lớp, tạo lớp và việc cần làm — frontend tự đăng nhập tài khoản giáo viên mẫu; khi tắt backend, giao diện tự dùng dữ liệu mẫu dự phòng như trước. Các trang còn lại hiện vẫn đọc dữ liệu mẫu dù endpoint backend đã sẵn sàng.
- Một số hành động như tạo bài tập, đồng bộ lịch, tải tài liệu, gọi video đang hiển thị toast để đánh dấu điểm nối tiếp theo.
- Giao diện tham khảo pattern/UX của ClassIn, không sử dụng logo, ảnh hay tài sản thương hiệu của ClassIn.
- Bước tiếp theo nên làm: nối nốt các trang Lịch dạy/Bài tập/Kho tài liệu/Tin nhắn/Phòng học với API đã có, rồi bổ sung WebRTC cho phòng học thật, lưu tệp lên S3, WebSocket thời gian thực và migration Flyway.
- Đã qua một vòng accessibility/readability (09/12/2026): cỡ chữ tối thiểu 11px, vùng bấm tối thiểu ~36px, focus-visible rõ ràng, modal trap focus và trả focus, tăng tương phản chữ mờ; phòng học có chọn slide (4 slide, phím mũi tên), chế độ trình chiếu và toàn màn hình dùng được.
