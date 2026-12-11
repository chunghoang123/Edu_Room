# Classroom Whiteboard Zoom Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm zoom/pan cho khung bảng trắng trong Classroom: nút −/+ theo mốc, nhãn % đặt lại 100%, Ctrl+lăn chuột zoom tại con trỏ, kéo pan khi >100%, phím +/−/0; vẽ vẫn đúng tọa độ khi đang zoom.

**Architecture:** Một state `zoom` (phần trăm) + `pan {x,y}` trong `Classroom` áp bằng CSS transform lên `.board-canvas`; `.board-wrap` thành vùng chứa `overflow: hidden` và là mốc tính pan/zoom-tại-con-trỏ. Tọa độ nét vẽ chuẩn hóa theo `getBoundingClientRect()` của canvas (`getNormalizedPoint` hiện có) nên không đổi định dạng lưu nét; ô video và dải học sinh nằm ngoài `.board-canvas` nên không phóng theo.

**Tech Stack:** React 19 + TypeScript, CSS thuần (`src/styles/classroom.css`), Material Symbols qua component `Icon`.

**Spec:** `docs/superpowers/specs/2026-12-11-classroom-zoom-design.md`

## Global Constraints

- Mốc nút bấm: 50/75/100/125/150/200/300%; lăn chuột (kèm Ctrl/Meta) liên tục trong 25–400%. Pan bị kẹp để khung bảng không ra khỏi tầm nhìn; về 100% thì pan = 0.
- Chỉ pan khi zoom >100% và đang ở công cụ "chọn" (hoặc người xem không phải staff); đang cầm bút (pen/highlight/line/rect/eraser) thì kéo vẫn vẽ như cũ.
- Mỗi người tự zoom riêng: không đồng bộ qua mạng, không lưu backend/localStorage; không pinch cảm ứng đợt này.
- Không đổi cơ chế vẽ/lưu nét (`strokesBySlide`, `getNormalizedPoint`), không đổi backend/API.
- Kiểm chứng: `npx tsc -b`, `npm run lint` (không tăng so baseline 17 warning), `npm run build` phải xanh.

## Review Focus

- Vẽ khi đang zoom 200%: nét phải nằm đúng vị trí con trỏ (tọa độ chuẩn hóa theo rect đã transform) — kiểm tra tay bằng thao tác vẽ thật trên phòng học LIVE.
- Pan kéo quá biên làm mất khung bảng khỏi tầm nhìn — phải bị kẹp bởi hàm clamp dùng kích thước layout (chưa transform) của bảng và vùng chứa.
- Ctrl+lăn chuột phóng to mặc định của trình duyệt nếu listener là passive — phải đăng ký non-passive qua ref và `preventDefault()`.
- Đổi slide khi đang zoom/pan: khung bảng giữ mức zoom, pan được kẹp lại hợp lệ; chuyển trang bằng phím mũi tên vẫn hoạt động cùng lúc với phím zoom.

---

### Task 1: Zoom/pan cho khung bảng trong Classroom

**Files:**
- Modify: `src/pages/Classroom.tsx` (state zoom/pan, transform, điều khiển ở `stage-toolbar-right` ~dòng 1136, phím tắt trong `onKeyDown` của `.board-canvas` ~dòng 1187, handlers pan + wheel)
- Modify: `src/styles/classroom.css` (`.board-wrap` overflow hidden; style cụm `.board-zoom-controls` dùng chung token)

**Interfaces:**
- Consumes: `getNormalizedPoint` hiện có (`Classroom.tsx:546-552`), `Icon` (`src/components/Icon.tsx`), các state `tool/isStaff/slideIndex` hiện có.
- Produces (cục bộ trong component, không export):
  - `const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200, 300]`
  - `zoom: number` (%), `pan: { x: number; y: number }`
  - `clampPan(nextPan, nextZoom): {x,y}` — tính từ `boardWrapRef` (kích thước vùng chứa) và layout size của `.board-canvas` (`offsetWidth/offsetHeight` không bị ảnh hưởng bởi transform): `maxX = max(0, (boardW*scale - wrapW)/2 + 40)`, tương tự Y; khi scale ≤ 1 trả `{0,0}`.
  - `stepZoom(direction: 1 | -1)` — nhảy tới mốc kề trong `ZOOM_LEVELS`; `resetZoom()` — zoom 100, pan 0; `applyZoom(nextZoom, cursor?: {x,y})` — kẹp 25–400, tính pan mới (zoom tại con trỏ theo công thức giữ điểm dưới con trỏ cố định so với tâm khung) rồi `clampPan`.

- [ ] **Step 1: Xác nhận baseline chưa có zoom**

Run: tìm `zoom` trong `src/pages/Classroom.tsx` và `src/styles/classroom.css`
Expected: không có điều khiển zoom (chỉ còn `transform: scale(0.95/0.96)` cho hiệu ứng nhấn nút). Chạy `npx tsc -b` phải PASS ở baseline.

- [ ] **Step 2: Thêm state và logic zoom/pan**

Trong `Classroom`: thêm state `zoom`, `pan`, ref `boardWrapRef` gắn vào `.board-wrap`, ref `panDragRef` cho phiên kéo pan; hằng số `ZOOM_LEVELS`; các hàm `clampPan`, `applyZoom`, `stepZoom`, `resetZoom` theo Interfaces. Đăng ký listener wheel non-passive bằng `useEffect` trên `boardWrapRef`: chỉ xử lý khi `ctrlKey || metaKey` — `preventDefault()`, tính tỉ lệ từ `deltaY` (`next = clamp(round(current * (deltaY < 0 ? 1.1 : 1/1.1)))`), vị trí con trỏ tương đối tâm vùng chứa, gọi `applyZoom(next, {x, y})`.

- [ ] **Step 3: Áp transform + pan bằng kéo + phím tắt**

- `.board-canvas`: thêm `style={{ transform: translate(pan) scale(zoom/100) }}`.
- Pan: `onPointerDown/Move/Up/Cancel` trên chính `.board-canvas` — chỉ bắt đầu pan khi `zoom > 100` và (`tool === 'select'` hoặc không phải staff); dùng `setPointerCapture` như handler vẽ hiện có, cập nhật pan theo delta chuột qua `clampPan`. Khi đang vẽ (canvas con bắt sự kiện) không pan.
- Phím tắt trong `onKeyDown` hiện có của `.board-canvas`: `+`/`=` tăng mốc, `-` giảm mốc, `0` reset; cập nhật `aria-label` nhắc các phím này. Mũi tên trái/phải chuyển slide giữ nguyên.

- [ ] **Step 4: Thêm cụm điều khiển ở stage-toolbar-right**

Trước nút Slide (sau nhãn trang): cụm `.board-zoom-controls` gồm nút trừ (`Icon zoom_out`, disabled khi zoom ≤ 50), nút nhãn `{zoom}%` (bấm đặt lại 100%), nút cộng (`Icon zoom_in`, disabled khi zoom ≥ 300) — dùng class `stage-small-button` sẵn có. CSS: `.board-wrap { overflow: hidden; }` và style nhãn % dùng mono, bề rộng tối thiểu để không nhảy layout khi đổi số chữ.

- [ ] **Step 5: Verify**

Run: `npx tsc -b`, `npm run lint`, `npm run build`
Expected: PASS; lint không tăng so baseline 17.
Kiểm tra tay trên phòng học LIVE (tài khoản giáo viên seed): bấm + đổi transform của `.board-canvas` đúng mốc và nhãn %; Ctrl+lăn chuột zoom mà trình duyệt không phóng trang; kéo pan ở 150% và bị kẹp ở biên; vẽ một nét ở 200% nằm đúng vị trí con trỏ; bấm nhãn % về 100% bảng trở lại giữa khung; chuyển slide khi đang zoom vẫn hoạt động.

- [ ] **Step 6: Commit**

```bash
git add src/pages/Classroom.tsx src/styles/classroom.css
git commit -m "feat: add zoom and pan to classroom whiteboard"
```

---

## Tự rà soát plan theo spec

- **Spec coverage:** mốc nút 50–300% + nhãn % đặt lại → Step 4; Ctrl+lăn chuột 25–400% tại con trỏ → Step 2; pan khi >100% ở công cụ chọn, đang cầm bút vẫn vẽ → Step 3; phím +/−/0 → Step 3; tọa độ vẽ giữ nguyên qua rect đã transform → kiểm chứng Step 5; overflow hidden của vùng chứa → Step 4; ngoài phạm vi (pinch, đồng bộ mạng, lưu trữ) → Global Constraints.
- **Review Focus:** nét vẽ khi zoom → Step 5 thao tác thật; clamp pan → hàm `clampPan` Step 2; wheel non-passive → Step 2; đổi slide khi đang zoom → Step 3 giữ nguyên handler phím mũi tên + Step 5 kiểm tra.
- **Nhất quán:** tên hàm/state trong Interfaces (`zoom`, `pan`, `clampPan`, `applyZoom`, `stepZoom`, `resetZoom`, `ZOOM_LEVELS`) dùng thống nhất trong các step; không phát sinh tên mới ở các bước sau.
