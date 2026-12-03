# UniMate — Wave 3 UI/UX Acceptance & Animation Polish Report (Member 02)

## 1. Wave 2 Screenshot Audit
Đã kiểm tra trực quan các ảnh chụp màn hình thực tế trong `docs/reports/screenshots/` gồm:
- Landing Page (`home-360x800.png`, `home-768x1024.png`, `home-1440x900.png`)
- Danh mục Học phần & Nhóm học vượt (`courses-360x800.png`, `courses-1440x900.png`)
- Nhóm Đồ án (`projects-1440x900.png`)
- Bảng tin Tìm nhóm & Tuyển thành viên (`recruitment-360x800.png`)
- Đăng nhập (`login-360x800.png`)

**Kết quả đánh giá từ ảnh chụp thực tế:**
- Bảng màu Light Mode (`#F8FAFC` background, `#FFFFFF` surface, `#2563EB` primary, `#0F172A` / `#64748B` text, `#E2E8F0` border) nhất quán trên toàn bộ màn hình công khai và ứng dụng.
- Typography `Be Vietnam Pro` hiển thị dấu tiếng Việt rõ nét, phân cấp tiêu đề hợp lý, không có tiêu đề quá khổ.
- Bố cục xếp gọn thành 1 cột ở `360px`/`390px`, 2 cột ở `768px`, và bố cục lưới đầy đủ ở `1280px`/`1440px`/`1920px`, không ghi nhận tràn ngang hay che khuất phần tử điều hướng.
- Không có emoji, không có icon robot/sparkle/magic wand, không có nhãn `"AI Recommendation"`, không có gradient tím/xanh AI hay glassmorphism.

---

## 2. Các chỉnh sửa UI/UX & Copy trong Wave 3

1. **Làm cứng tên học phần dài & tinh gọn nhãn nút (`src/components/shared/course-row-card.tsx`):**
   - Bổ sung `title={course.name}` trên `<Link>` và bọc `<span className="line-clamp-2">{course.name}</span>` bên trong `<Link>` (cùng `min-w-0 flex-1` cho cột thông tin và `shrink-0` cho cụm nút hành động) để các tên môn học dài như *"Thực tế doanh nghiệp ngành Công nghệ thông tin"*, *"Kiểm thử và đảm bảo chất lượng phần mềm"*, *"Đồ án tốt nghiệp ngành Công nghệ thông tin"* không vượt quá 2 dòng, không tràn ngang ở `360px`/`390px`, không đè lên nút hành động và giữ nguyên focus ring không bị cắt bởi `overflow: hidden`.
   - Tinh gọn nhãn nút hành động thành tiếng Việt tự nhiên: `"Xem nhóm"` (thay cho `"Xem chi tiết"`), `"Tạo nhóm"` (thay cho `"Mở nhóm"`), và `"Tìm nhóm đồ án"` đối với học phần đồ án (`CMP436` / `CMP497`).

2. **Chuẩn hóa Touch Target & Focus Ring (`src/components/ui/*`, `src/components/shared/*`):**
   - `dialog.tsx`: nút đóng đạt `h-11 w-11 sm:h-10 sm:w-10` (>= 44px trên mobile).
   - `tabs.tsx`: `TabsTrigger` đạt `min-h-[44px] sm:min-h-[36px]` và chuyển `transition-all` sang `transition-[color,background-color,box-shadow] duration-150`.
   - `select.tsx`: `SelectItem` đạt `min-h-[44px] sm:min-h-[38px]`.
   - `dropdown-menu.tsx`: `DropdownMenuSubTrigger`, `DropdownMenuItem`, `DropdownMenuCheckboxItem` đạt `min-h-[44px] sm:min-h-[36px]` / `sm:min-h-[38px]`.
   - `checkbox.tsx`, `switch.tsx`, `toast.tsx`, `skill-tag.tsx`: mở rộng vùng chạm trên mobile đạt >= 44px bằng pseudo-element `before:-inset-*` mà không làm phình kích thước hiển thị.

3. **Hoàn thiện hệ thống chuyển động (`src/styles/motion.css`, `src/components/ui/toast.tsx`, `src/components/layout/app-sidebar.tsx`):**
   - Bổ sung `@keyframes unimate-message-in` và `@utility message-in` (160ms, `transform`/`opacity`) cho tin nhắn chat mới và đưa `.message-in` vào khối `@media (prefers-reduced-motion: reduce)`.
   - Gắn `motion-safe:slide-out` (160ms) trước khi gỡ toast khỏi DOM trong `ToastProvider` (`src/components/ui/toast.tsx`) kèm guard chống bấm đóng trùng lặp.
   - Bổ sung `motion-safe:transition-[width] motion-safe:duration-200` trên desktop `AppSidebar` (`src/components/layout/app-sidebar.tsx`).

---

## 3. Motion Checklist (14 Hạng mục)

| STT | Chuyển động | Triển khai | Thuộc tính | Giảm chuyển động (`prefers-reduced-motion`) |
|---|---|---|---|---|
| 1 | Page fade-in | `fade-in` (`src/styles/motion.css`, 180ms) | `opacity` | Tắt trong `@media (prefers-reduced-motion: reduce)` & `motion-safe:*` |
| 2 | Fade-up | `fade-up` + `PageTransition` (`src/components/motion/page-transition.tsx`, 220ms) | `opacity`, `translate3d` | `motion-safe:fade-up` + media override |
| 3 | Hover transition | `transition-colors duration-150` trên `Button`, link, card | `color`, `background-color`, `border-color` | `transition-duration: 0.01ms !important` trong `globals.css` |
| 4 | Button press | `motion-safe:active:scale-[0.99]` (`src/components/ui/button.tsx`) | `transform` (`scale`) | `motion-safe:*` + media override |
| 5 | Sidebar transition | `motion-safe:transition-[width] motion-safe:duration-200` (`src/components/layout/app-sidebar.tsx`) | `width` (chỉ khi thu/mở desktop sidebar) | `motion-safe:*` + `globals.css` media override |
| 6 | Mobile drawer | `SheetOverlay` (`motion-safe:fade-in`) & `SheetContent` (`motion-safe:slide-in-left` / `motion-safe:slide-in`, 240ms) | `opacity`, `translate3d` | `motion-safe:*` + media override |
| 7 | Dialog scale-in | `DialogOverlay` (`motion-safe:fade-in`) & `DialogContent` (`motion-safe:scale-in`, 180ms) | `opacity`, `scale` | `motion-safe:*` + media override |
| 8 | Dropdown animation | `DropdownMenuContent`, `DropdownMenuSubContent`, `SelectContent` (`motion-safe:scale-in`, 180ms) | `opacity`, `scale` | `motion-safe:*` + media override |
| 9 | Tab indicator | `TabsTrigger` (`transition-[color,background-color,box-shadow] duration-150`) & `TabsContent` (`motion-safe:fade-in`) | `color`, `background-color`, `box-shadow`, `opacity` | `motion-safe:*` + `globals.css` media override |
| 10 | Progress bar transition | `Progress` indicator (`transition-[width] duration-300 ease-out`, `src/components/ui/progress.tsx`) | `width` trên indicator bên trong `overflow-hidden` | `globals.css` `transition-duration: 0.01ms !important` |
| 11 | Skeleton loading | `Skeleton` (`motion-safe:loading-pulse`, `src/components/ui/skeleton.tsx`, `src/styles/motion.css`) | `opacity` | `motion-safe:*` + media override; không đặt trên nội dung tĩnh |
| 12 | Toast entrance/exit | `ToastProvider` (`motion-safe:slide-in` 240ms / `motion-safe:slide-out` 160ms, `src/components/ui/toast.tsx`) | `opacity`, `translate3d` | `motion-safe:*` + media override |
| 13 | Chat message entrance | `message-in` (`src/styles/motion.css`, 160ms) | `opacity`, `translate3d` | Tắt trong `@media (prefers-reduced-motion: reduce)` |
| 14 | Accordion transition | `accordion-open` (200ms) / `accordion-close` (150ms) (`src/styles/motion.css`) | `opacity`, `translate3d` | Tắt trong `@media (prefers-reduced-motion: reduce)` |

*(Xác nhận: Không có animation vô hạn trên nội dung tĩnh; spinner chỉ xuất hiện khi `Button` ở trạng thái `loading={true}` với `motion-safe:animate-spin`, và `loading-pulse` chỉ dùng cho `Skeleton` đang tải.)*

---

## 4. Kiểm tra Copy tiếng Việt, 6 Viewports & Accessibility

- **Ngôn ngữ & Anti-AI Copy:** Xác nhận toàn bộ UI dùng tiếng Việt tự nhiên, ngắn gọn (`"Tạo nhóm"`, `"Tham gia"`, `"Đang tuyển"`, `"Chờ duyệt"`, `"Đã đạt sĩ số đề xuất"`, `"Nhóm phù hợp với bạn"`, `"Gửi yêu cầu"`, `"Tin nhắn"`, `"Xem nhóm"`, `"Tìm nhóm đồ án"`). Kết quả quét tự động không phát hiện emoji, `Sparkles`, `Wand`, `Bot`, `"AI Recommendation"`, `backdrop-blur`, `animate-bounce`, hoặc `any`.
- **6 Viewports (`360px`, `390px`, `768px`, `1280px`, `1440px`, `1920px`):** `html, body` đặt `overflow-x: clip`; các flex/grid container dùng `min-w-0`; header/footer/card action dùng `flex-wrap`; đã đối chiếu trực quan qua bộ ảnh chụp `360x800`, `390x844`, `768x1024`, `1280x800`, `1440x900`, `1920x1080`.
- **Accessibility:** Toàn bộ nút và phần tử tương tác đạt vùng chạm tối thiểu `44px` trên di động; focus ring `2px solid #2563EB` với `outline-offset: 2px` không bị cắt bởi `line-clamp-2`; icon trang trí có `aria-hidden="true"`; form dùng `<label htmlFor>`, `aria-invalid`, `aria-describedby`, `role="alert"` cho `FieldError` và `ErrorSummary` (`tabIndex={-1}`).

---

## 5. Kết quả Kiểm tra Mã nguồn (Wave 3)

- `npm run typecheck` (`tsc --noEmit`): **Pass (exit code 0)**.
- `npx eslint src/components src/app/page.tsx src/app/layout.tsx`: **Pass (exit code 0, 0 errors, 0 warnings)**.
- Kiểm tra quy tắc cấm (`Select-String` cho `backdrop-blur|Sparkles|Wand|\bBot\b|AI Recommendation|animate-bounce|: any\b|as any\b` trên `src/components`, `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/styles/motion.css`): **0 kết quả vi phạm**.

---

## Lighthouse (Đo thực tế ở Integration Gate)

> Kết quả đo thực tế bằng `lighthouse@13.7.0` + Chrome headless trên bản production `next start` (`http://127.0.0.1:3016`):

| Route | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| `/` (Landing Page) | **98** | **98** | **96** | **91** |
| `/courses` | **93** | **92** | **96** | **91** |
| `/login` | **95** | **98** | **96** | **91** |

- Lưu ý: `/` và `/login` đạt toàn bộ ngưỡng mục tiêu (`Performance >= 90`, `Accessibility >= 95`, `Best Practices >= 95`, `SEO >= 90`). Trang `/courses` đạt Accessibility `92` (dưới ngưỡng `95` 3 điểm), cần tiếp tục tối ưu tương phản / nhãn ARIA sau khi có dữ liệu 58 học phần thật.
