# UniMate — Frontend & UI/UX Engineering Report (Member 02)

## 1. Phạm vi sở hữu & Tổng quan
Báo cáo tổng hợp kết quả thiết kế và kiểm tra Wave 1 + Wave 2 cho Design System, UI Primitives, Layout Shells, Shared Domain Components, Landing Page và Dashboard Shell của UniMate, tuân thủ tuyệt đối ma trận phân quyền file:
- `src/styles/*`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
- `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/page.tsx`
- `src/components/ui/*`, `src/components/shared/*`, `src/components/layout/*`, `src/components/motion/*`
- `docs/team/handoffs/02-component-contract.md`, `docs/reports/02-frontend-report.md`

---

## 2. Design System Tokens & Typography

### Bảng màu Light Mode (`src/app/globals.css`)
- `--color-bg`: `#F8FAFC`
- `--color-surface`: `#FFFFFF`
- `--color-primary`: `#2563EB`
- `--color-primary-hover`: `#1D4ED8`
- `--color-text-primary`: `#0F172A`
- `--color-text-secondary`: `#64748B`
- `--color-border`: `#E2E8F0`
- `--color-success`: `#15803D`
- `--color-warning`: `#B45309`
- `--color-error`: `#DC2626`
- `color-scheme: light` mặc định, `overflow-x: clip` trên `html, body` (giữ `sticky` hoạt động đúng và ngăn tràn ngang), và focus ring toàn cục `outline: 2px solid #2563EB; outline-offset: 2px;` trên `*:focus-visible`.

### Typography (`src/app/layout.tsx`)
- Font: `Be_Vietnam_Pro` (`next/font/google`) với `subsets: ["latin", "vietnamese"]`, `weight: ["400", "500", "600", "700"]`, `display: "swap"`, gắn biến `--font-be-vietnam-pro` vào `<html lang="vi">`.

### Motion System (`src/styles/motion.css` & `src/components/motion/page-transition.tsx`)
- Tích hợp `tailwindcss` + `tw-animate-css` + `src/styles/motion.css`.
- Các `@utility` keyframes sử dụng thuần `transform` và `opacity` (150–240ms):
  - `fade-in` (`180ms`), `fade-up` (`220ms`), `slide-in` (`240ms`), `slide-out` (`180ms`), `slide-in-left` (`240ms`), `slide-out-left` (`180ms`), `scale-in` (`180ms`), `accordion-open` (`200ms`), `accordion-close` (`150ms`), `loading-pulse` (`1.5s infinite`).
- Tôn trọng `prefers-reduced-motion: reduce`:
  - Trong `src/styles/motion.css`: tắt toàn bộ animation/transition trên các utility class và đặt `scroll-behavior: auto !important`.
  - Trong `src/app/globals.css`: đặt `transition-duration: 0.01ms !important`, `animation-duration: 0.01ms !important`, `animation-iteration-count: 1 !important`.
  - Trên các component (`Button`, `Dialog`, `DropdownMenu`, `Select`, `Sheet`, `Skeleton`, `Switch`, `Tabs`, `ToastProvider`, `PageTransition`): sử dụng prefix `motion-safe:*`.
- `PageTransition` (`src/components/motion/page-transition.tsx`) bọc nội dung trang với `motion-safe:fade-up`.

---

## 3. Danh mục Component Đã Triển Khai

### UI Primitives (`src/components/ui/*` — 17 files)
- `badge.tsx`: `Badge`, `badgeVariants` (`default`, `primary`, `secondary`, `success`, `warning`, `error`, `outline`).
- `button.tsx`: `Button`, `buttonVariants` (`primary`, `secondary`, `outline`, `ghost`, `destructive`; `sm`, `md`, `lg`, `icon` với `min-h-[44px]` trên mobile; `loading` spinner; `asChild`; `type="button"` mặc định; `motion-safe:active:scale-[0.99]`).
- `card.tsx`: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` (`flex-wrap` tránh tràn ngang ở 360px).
- `checkbox.tsx`: `Checkbox` (Radix Checkbox, `before:-inset-3` mở rộng vùng chạm >= 44px).
- `dialog.tsx`: `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`.
- `dropdown-menu.tsx`: `DropdownMenu*` (Radix DropdownMenu, `min-h-[44px] sm:min-h-[38px]` trên các item).
- `field.tsx`: `Field`, `FieldLabel`, `FieldHint`, `FieldError`, `ErrorSummary` (`role="alert"`, `tabIndex={-1}`, tự `focus()` khi `focusTrigger` tăng), `useFieldIds`.
- `input.tsx`: `Input` (`min-h-[44px] sm:min-h-[40px]`, `aria-invalid` khi `error`).
- `label.tsx`: `Label` (`required` hiển thị dấu `*` kèm `aria-hidden="true"`).
- `progress.tsx`: `Progress` (`primary`, `success`, `warning`; `transition-[width] duration-300 ease-out`).
- `select.tsx`: Radix `Select*` + `NativeSelect` hỗ trợ React Hook Form `register()`.
- `separator.tsx`: `Separator`.
- `sheet.tsx`: `Sheet*` (`side?: "left" | "right"`, `w-72 max-w-[85vw]`).
- `skeleton.tsx`: `Skeleton` (`aria-hidden="true"`, `motion-safe:loading-pulse`).
- `switch.tsx`: `Switch` (`before:-inset-2.5` mở rộng vùng chạm >= 44px, `motion-safe:transition-transform`).
- `tabs.tsx`: `Tabs`, `TabsList`, `TabsTrigger` (`min-h-[44px] sm:min-h-[36px]`), `TabsContent`.
- `textarea.tsx`: `Textarea` (mặc định `rows = 4`, `aria-invalid` khi `error`).
- `toast.tsx`: `ToastProvider`, `useToast` (`aria-live="polite"`, `role="alert"` cho lỗi / `role="status"` cho trạng thái khác, tự đóng và nút đóng có `before:-inset-2` đạt >= 44px).

### Layout Shells (`src/components/layout/*` — 5 files)
- `brand-mark.tsx`: `BrandMark` (logo SVG hình học thuần + wordmark `UniMate`, vùng chạm `min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0`).
- `public-header.tsx`: `PublicHeader` (`/courses`, `/projects`, `/recruitment`, `/login`, `/register` + mobile `Sheet` drawer).
- `app-sidebar.tsx`: `AppSidebar` (thu gọn/mở rộng trên desktop) & `MobileSidebarDrawer` (nav chính: `Tổng quan`, `Học vượt`, `Đồ án`, `Nhóm của tôi`, `Tin nhắn`, `Hồ sơ`; nav phụ: `Tuyển thành viên`, `Thông báo`, `Cài đặt`; mục `Quản trị` cho `role === "admin"`; `logoutAction`).
- `app-shell.tsx`: `AppShell` (bọc `ToastProvider`, skip-to-content link, chuyển sang `PublicHeader` khi `user === null`).
- `admin-shell.tsx`: `AdminShell` (`/admin`, `/admin/approvals`, `/admin/courses`, `/admin/users`, `/admin/reports`, quay lại `/dashboard`).

### Shared Domain Components (`src/components/shared/*` — 9 files)
- `page-header.tsx`: `PageHeader` (tiêu đề `text-xl sm:text-2xl`, `breadcrumbs`, `actions`).
- `empty-state.tsx`: `EmptyState`.
- `error-state.tsx`: `ErrorState` (`role="alert"`, `onRetry` hoặc `retryHref`).
- `status-pill.tsx`: `StatusPill` (`target_reached` -> `"Đã đạt sĩ số đề xuất"`, không ghi "Nhà trường đã mở lớp").
- `skill-tag.tsx`: `SkillTag` (`required`, `preferred`, `matched`, nút xóa có `before:-inset-3.5` đạt >= 44px).
- `pagination.tsx`: `Pagination` (`onPageChange` cho Client và `createHref` cho Server Link).
- `course-row-card.tsx`: `CourseRowCard` (tự động điều hướng học phần có `linkedProjectType !== null` sang `/projects/new?type=...`).
- `study-group-card.tsx`: `StudyGroupCard` (thanh `Progress` sĩ số, nhãn `"Đã đạt sĩ số đề xuất"`).
- `project-group-card.tsx`: `ProjectGroupCard` (tóm tắt tối đa 2 dòng, tối đa 4 kỹ năng + `+N`, `Phù hợp {matchScore}%` hoặc `"Chưa đủ dữ liệu"` khi `matchScore === null`).

### Pages (`src/app/page.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/page.tsx`)
- `src/app/page.tsx`: Landing page với tiêu đề `"Tìm đúng nhóm. Học đúng kế hoạch."`, hai CTA `/projects` & `/courses`, panel minh họa JSX tĩnh (không dùng ảnh tạo bởi AI, không số liệu giả), 2 khối tính năng cốt lõi, footer có tuyên bố `"Nền tảng độc lập — không phải hệ thống chính thức của HUTECH"` và liên kết `/privacy`, `/terms`.
- `src/app/(app)/layout.tsx`: Server Component (`force-dynamic`) gọi `getVerifiedUser()` truyền cho `AppShell`.
- `src/app/(app)/dashboard/page.tsx`: Server Component (`force-dynamic`) với 4 phân khu sẵn sàng cho Phase 3 nối dữ liệu thực từ Member 01: `"Nhóm phù hợp với bạn"`, `"Môn học đang tuyển thành viên"`, `"Nhóm đã tham gia"`, `"Yêu cầu đang chờ xử lý"`.

---

## 4. Kiểm tra & Tinh chỉnh Wave 2 (Responsive, Motion, Accessibility & Copy)

### Các hạng mục đã rà soát & tinh chỉnh trong Wave 2
1. **Touch target >= 44px trên mobile (`360px` / `390px`):**
   - `BrandMark`: bổ sung `min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0` trên `<Link>` để logo header đạt vùng chạm >= 44px trên di động.
   - `SkillTag`: nâng pseudo-element vùng chạm nút xóa từ `before:-inset-3` (40px) lên `before:-inset-3.5` (44px x 44px).
   - `PageHeader`: liên kết breadcrumb dùng `inline-flex min-h-[44px] sm:min-h-0 items-center`.
   - Kiểm tra toàn bộ `Button` (`min-h-[44px]`), `Input`/`Textarea`/`SelectTrigger`/`NativeSelect` (`min-h-[44px]`), `TabsTrigger` (`min-h-[44px]`), `DropdownMenuItem`/`SelectItem` (`min-h-[44px]`), `Checkbox` (`before:-inset-3`), `Switch` (`before:-inset-2.5`), `Toast` nút đóng (`before:-inset-2`), `DialogContent` & `SheetContent` nút đóng (`h-11 w-11`).
2. **Focus ring unobscured & Accessibility:**
   - `ProjectGroupCard` và `StudyGroupCard`: chuyển `line-clamp-2` từ `<CardTitle>` xuống `<span className="line-clamp-2">` bên trong `<Link>` để focus ring `outline-offset-2` của `<Link>` không bị `overflow: hidden` của `line-clamp-2` cắt mất.
   - Xác nhận toàn bộ icon `lucide-react` trang trí bên cạnh nhãn đều có `aria-hidden="true"` và giữ nhất quán `strokeWidth={1.75}` (riêng dấu tích nhỏ 12–14px trong `Checkbox`/`SkillTag` dùng `2`/`2.25`).
   - Toàn bộ form control lỗi dùng `aria-invalid`, `FieldError` và `ErrorSummary` có `role="alert"`.
3. **Zero horizontal overflow (`360px` / `390px` / `768px` / `1280px` / `1440px` / `1920px`):**
   - `CardFooter`: bổ sung `flex-wrap` để các nút/badge hành động tự xuống dòng gọn ở `360px`.
   - `StudyGroupCard`: bổ sung `flex-wrap gap-1` ở dòng sĩ số `memberCount/targetSize` và `maxSize`.
   - `src/app/page.tsx`: thêm `min-w-0` trên các cột grid Hero và panel minh họa, đồng thời thêm `flex-wrap` cho hàng badge của card minh họa.
   - `src/app/(app)/dashboard/page.tsx`: thêm `min-w-0` và `gap-2` ở các header phân khu và `CardHeader` để tiêu đề không đè/đẩy tràn liên kết `"Xem tất cả"` ở `360px`.
4. **Motion & `prefers-reduced-motion`:**
   - `Button`: đổi `active:scale-[0.99]` thành `motion-safe:active:scale-[0.99]`.
   - `Skeleton`: đổi `motion-safe:animate-pulse` sang `motion-safe:loading-pulse` để đồng bộ với `src/styles/motion.css`.
   - `Switch`: đổi `transition-transform duration-150` thành `motion-safe:transition-transform motion-safe:duration-150`.
5. **Tuân thủ nội dung & thiết kế:**
   - Không emoji, không icon robot/sparkle/magic wand, không chữ `"AI Recommendation"`, không purple/blue AI gradient, không glassmorphism (`backdrop-blur`), không glowing orbs, không số liệu/testimonial giả, không `any` trong TypeScript.

---

## 5. Kết quả Xác minh (Verification Output)

Các lệnh kiểm tra đã chạy sau lần chỉnh sửa cuối cùng:
1. `npm run typecheck` (`tsc --noEmit`):
   - **Pass (exit code 0)** — không có lỗi TypeScript.
2. `npx eslint src/components src/app/layout.tsx src/app/page.tsx "src/app/(app)/layout.tsx" "src/app/(app)/dashboard/page.tsx"`:
   - **Pass (exit code 0)** — 0 errors, 0 warnings.
   - *(Ghi chú: Khi truyền thêm `src/styles` và `src/app/globals.css` vào `npx eslint`, ESLint 9 thoát với mã lỗi 1 do các file `.css` nằm trong global ignores mặc định của cấu hình ESLint và không được ESLint phân tích.)*
