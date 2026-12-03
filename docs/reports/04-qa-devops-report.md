# Báo cáo QA, Realtime & DevOps — Member 04

Ngày lập: 2026-12-03
Phạm vi phụ trách: Chat Realtime, Notifications Realtime, Moderation/Reports, Admin Dashboard, Cấu hình kiểm thử & CI/CD, SQL RLS Test Suite, Playwright E2E + Responsive Audit + Screenshots.

---

## 1. Tóm tắt Kết quả Kiểm thử Thực tế (Observed Results)

| Hạng mục | Lệnh chạy | Kết quả quan sát | Ghi chú |
|---|---|---|---|
| **ESLint** | `npm run lint` | **PASS** (0 errors, 0 warnings) | Đã khắc phục 4 lỗi React 19 ESLint (`react-hooks/refs`, `react-hooks/set-state-in-effect`) trong `use-realtime-chat.ts` và `use-realtime-notifications.ts` |
| **TypeScript Strict** | `npm run typecheck` | **PASS** (0 errors) | `strict: true`, `noUncheckedIndexedAccess: true`, zero `any` |
| **Vitest Unit & Integration** | `npm run test:unit` | **PASS** (8/8 files, 38/38 tests) | Gồm `tests/unit/chat/state.test.ts` (5), `tests/unit/security/moderation-admin.test.ts` (3), `tests/unit/auth-security/security.test.ts` (6), cùng các suite của Member 03 |
| **Production Build** | `npm run build` | **PASS** | Next.js 16.5.0 (Turbopack) build thành công toàn bộ 29 routes bao gồm `/messages`, `/notifications`, `/admin`, `/admin/approvals`, `/admin/courses`, `/admin/users`, `/admin/reports` |
| **Playwright E2E (Local)** | `npm run test:e2e` | **13 passed, 2 skipped, 0 failed** (10.4s) | Kiểm tra public/auth guards, open-redirect, XSS query param, reduced-motion, keyboard Tab focus, 6 viewport không overflow ngang, 0 lỗi console |
| **Playwright Live Supabase** | `tests/e2e/live-supabase.spec.ts` | **SKIPPED** (2 tests) | Bị chặn bởi `BLK-02` (`E2E_SUPABASE_ENABLED !== "true"`) |
| **PostgreSQL SQL RLS Suite** | `supabase/tests/rls_and_business_logic.sql` | **BLOCKED (Chưa chạy live)** | Bị chặn bởi `BLK-02` (chưa có Supabase URL/keys live & Docker Desktop daemon tắt) |

---

## 2. Chi tiết Các Module Đã Hoàn thành (Wave 1 & Wave 2)

### 2.1 Chat Realtime & Contact Requests
- `src/features/chat/schemas.ts`, `state.ts`, `queries.ts`, `actions.ts`, `use-realtime-chat.ts`
- `src/features/chat/components/messages-workspace.tsx` & `src/app/(app)/messages/page.tsx`
- Hỗ trợ danh sách hội thoại + tab lời mời kết nối, chia 2 cột trên desktop và chuyển đổi 2 màn hình danh sách/luồng tin nhắn trên mobile, phân trang keyset cursor `(created_at, id)` với nút "Tải tin nhắn cũ hơn", optimistic UI với `clientMessageId` idempotent & nút "Thử lại" khi gửi lỗi, banner trạng thái kết nối realtime & thu hồi quyền truy cập ngay lập tức, kèm dialog báo cáo tin nhắn giới hạn snapshot.

### 2.2 Thông báo Realtime
- `src/features/notifications/queries.ts`, `actions.ts`, `use-realtime-notifications.ts`
- `src/features/notifications/components/notifications-center.tsx` & `src/app/(app)/notifications/page.tsx`
- Đăng ký kênh `notifications:${userId}`, đồng bộ lại khi reconnect, lọc "Tất cả" / "Chưa đọc", đánh dấu từng thông báo hoặc tất cả là đã đọc.

### 2.3 Moderation & Admin Dashboard (`/admin/*`)
- `src/features/moderation/schemas.ts`, `actions.ts`
- `src/features/admin/schemas.ts`, `queries.ts`, `actions.ts`, `components/*`
- Routes tách biệt dưới `src/app/(admin)/layout.tsx` (`requireAdminPage()` + `AdminShell`):
  - `/admin`: Thống kê tổng quan & nhật ký kiểm duyệt gần đây
  - `/admin/approvals`: Duyệt/từ chối/ẩn nhóm học vượt, nhóm đồ án, bài đăng tuyển; bắt buộc nhập lý do tối thiểu 4 ký tự khi từ chối hoặc ẩn (`Dialog` + `ErrorSummary`)
  - `/admin/courses`: Thống kê tín chỉ (`computeCatalogCreditSummary`), gắn `<CourseImportWizard />` của Member 03, bật/tắt `allow_study_group` cho từng học phần
  - `/admin/users`: Khóa/mở khóa tài khoản kèm lý do bắt buộc (chặn tự khóa chính mình) và quản lý danh mục kỹ năng chuẩn hóa (`skills`)
  - `/admin/reports`: Xử lý báo cáo vi phạm (chỉ xem `evidence_snapshot` giới hạn, không đọc đại trà DM riêng) và xem toàn bộ `moderation_logs`

---

## 3. Kiểm thử Responsive 6 Viewport & Ảnh chụp Màn hình Thực tế

Các viewport đã kiểm thử bằng Playwright Chromium (`scrollWidth <= innerWidth`, 0 lỗi console, 0 pageerror):
- `1920x1080` — PASS
- `1440x900` — PASS
- `1280x800` — PASS
- `768x1024` — PASS
- `390x844` — PASS
- `360x800` — PASS

Thư mục ảnh chụp thực tế: `docs/reports/screenshots/`:
- `home-1920x1080.png`, `home-1440x900.png`, `home-1280x800.png`, `home-768x1024.png`, `home-390x844.png`, `home-360x800.png`
- `courses-1440x900.png`, `courses-360x800.png`
- `login-1440x900.png`, `login-360x800.png`
- `projects-1440x900.png`, `projects-360x800.png`
- `recruitment-1440x900.png`, `recruitment-360x800.png`

---

## 4. Phân tách Nghiệm thu Local vs Live/Preview Blockers

- **Đã nghiệm thu hoàn chỉnh ở Local (Local Build + Mocked/Pure Unit + Unconfigured Next.js Runtime):**
  - Lint, TypeScript strict, 38 Vitest unit/integration tests, Production build 29 routes, 13 Playwright E2E/Responsive/Security tests, và ảnh chụp thực tế.
- **Chưa thể nghiệm thu trực tiếp trên môi trường Live/Preview (Blocked):**
  - **BLK-01:** Thiếu file `data/unimate_hutech_cntt_courses.csv` (58 học phần CNTT HUTECH) — hiện chỉ kiểm thử bằng `data/demo_courses_sample.csv`.
  - **BLK-02:** Chưa có thông tin dự án Supabase thật (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) và Docker Desktop đang tắt nên chưa chạy `supabase db push`, `supabase/tests/rls_and_business_logic.sql`, và `tests/e2e/live-supabase.spec.ts` (2 tests).
  - **BLK-03:** Chưa cấu hình GitHub remote để kích hoạt `.github/workflows/ci.yml` trên runner GitHub Actions.
  - **BLK-04:** Chưa liên kết Vercel project/credentials nên chưa có Preview URL hay kết quả Lighthouse thực tế trên URL triển khai.
