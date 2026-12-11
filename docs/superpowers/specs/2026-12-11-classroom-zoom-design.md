# Thiết kế: Zoom bảng trắng/slide trong Classroom

- Ngày: 11/12/2026
- Trạng thái: Chờ duyệt
- Phạm vi đã chốt: Zoom bảng trắng/slide trong Classroom theo Cách A — transform cả khung bảng, giữ logic vẽ hiện tại.

## Mục tiêu

Người dùng Classroom phóng/thu nhỏ được toàn bộ khung bảng (slide nền + lớp vẽ + sticky) bằng nút −/+ kèm nhãn %, Ctrl+lăn chuột, phím +/−/0; kéo để pan khi zoom >100%. Mỗi người tự zoom riêng trên máy mình, không đồng bộ qua mạng.

## Thiết kế

- **Trạng thái:** `zoom` (mặc định 100), `pan {x, y}` (mặc định 0). Các mốc nút bấm: 50/75/100/125/150/200/300%. Lăn chuột giữ Ctrl/Meta cho mức liên tục, kẹp trong khoảng 25–400%.
- **Áp dụng transform:** `.board-canvas` nhận `style.transform = translate(panX, panY) scale(zoom/100)` (gốc transform ở tâm). `.board-wrap` đổi sang `overflow: hidden` để pan tự quản lý thay vì thanh cuộn của trình duyệt. Ô video giáo viên và dải học sinh nằm ngoài `.board-canvas` nên không bị phóng theo.
- **Tọa độ vẽ giữ nguyên:** nét vẽ lưu theo tọa độ chuẩn hóa 0–1 tính từ `getBoundingClientRect()` của canvas (`Classroom.tsx` — `getNormalizedPoint`), rect này đã bao gồm transform nên vẽ khi đang zoom vẫn đúng vị trí con trỏ; không đổi định dạng nét lưu trữ, không đổi backend.
- **Pan:** khi zoom >100% và công cụ đang là "chọn" (hoặc người xem không phải staff), kéo trên khung bảng sẽ pan; nếu đang cầm bút (pen/highlight/line/rect/eraser) thì kéo vẫn vẽ như cũ. Độ pan bị kẹp theo kích thước khung và mức zoom để không kéo bảng ra khỏi tầm nhìn. Về 100% thì pan tự về 0.
- **Zoom tại con trỏ khi lăn chuột:** điểm nằm dưới con trỏ được giữ cố định tại chỗ bằng cách tính lại pan theo tỉ lệ zoom mới/cũ; đăng ký listener wheel dạng non-passive qua ref của `.board-wrap` để `preventDefault()` được việc phóng to mặc định của trình duyệt.
- **Điều khiển:** cụm nút ở thanh công cụ sân khấu (`stage-toolbar-right`) cạnh nút Slide/Trình chiếu: nút trừ, nút nhãn % (bấm vào đặt lại 100% + pan 0), nút cộng; tắt nút trừ/ cộng ở hai đầu mốc. Phím `+`/`−`/`0` khi khung bảng đang focus cũng điều khiển zoom (ghi vào `aria-label` của khung). Icon dùng Material Symbols (`zoom_in`, `zoom_out`) qua component `Icon` sẵn có.

## Ngoài phạm vi

- Chạm pinch hai ngón trên cảm ứng (chỉ nút bấm + Ctrl+lăn chuột + kéo pan).
- Đồng bộ mức zoom giữa các thành viên trong buổi (mỗi máy tự chỉnh).
- Lưu mức zoom xuống backend/localStorage.
- Zoom toàn giao diện hoặc zoom ô video.

## Kiểm chứng

- `npx tsc -b`, `npm run lint` (không tăng warning so baseline 17), `npm run build` phải xanh.
- Kiểm tra tay trên phòng học LIVE: bấm +/− đổi transform đúng mốc; nhãn % khớp; Ctrl+lăn chuột zoom và điểm dưới con trỏ đứng yên; kéo pan khi 150% và bị kẹp ở biên; vẽ một nét khi đang zoom 200% thấy nằm đúng vị trí con trỏ; về 100% bảng trở lại giữa khung; chuyển slide khi đang zoom vẫn xem được.

## Các cách làm đã cân nhắc

- **Đã chọn — Transform cả khung bảng:** đúng bản chất zoom bảng, tận dụng tọa độ chuẩn hóa sẵn có, không đổi cơ chế vẽ.
- Loại — Zoom bằng vùng cuộn: canvas phải tính lại kích thước thật theo mức zoom, dễ lệch nét và rung khi vẽ.
- Loại — Chỉ phóng chữ trên slide: nét bút không phóng theo nên trông lệch, không đúng nghĩa zoom bảng trắng.
