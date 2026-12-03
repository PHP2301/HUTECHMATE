# UniMate — Nhật ký Tiến độ (Progress Log)

## Giai đoạn 0 — Khảo sát Workspace (DONE)
- Xác nhận thư mục `d:\PTPMMNM` trống khi bắt đầu.
- Xác nhận công cụ: Node `v26.13.0`, npm `11.6.2`, Git `2.55.0`, Python `3.15.2`, Docker `29.9.3` (daemon chưa chạy), Vercel CLI `50.39.0` (lỗi module `@vercel/python-analysis`), chưa có `gh` CLI.
- Ghi nhận thiếu `data/unimate_hutech_cntt_courses.csv` và biến môi trường Supabase (`BLK-01`, `BLK-02`, `BLK-03`, `BLK-04`).

## Giai đoạn 1 — Foundation (DONE)
- Khởi tạo Git repository (`main`, commit nền tảng `ca219d9`).
- Thiết lập Next.js 16.5.0, React 19.3.1, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4.3.5, ESLint flat config (`eslint-config-next/core-web-vitals` + `typescript`), `.env.example`.
- Hoàn thiện 7 tài liệu quản lý dự án (`docs/team/*`), `supabase/config.toml`, 8 SQL migrations có thứ tự (`202612030001`..`202612030008`), và toàn bộ `src/lib/*`, `src/types/*`, `src/proxy.ts`.

## Giai đoạn 2 — Phát triển Song song 4 Thành viên (DONE)
- **Member 01:** Auth & Profile actions/schemas/components, `/auth/callback`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/onboarding`, `/profile`, `/settings`, `/privacy`, `/terms`, và `tests/unit/auth-security/security.test.ts`.
- **Member 02:** Design system tokens, `src/styles/motion.css`, 18 UI primitives (`src/components/ui/*`), Layout shells (`PublicHeader`, `AppSidebar`, `AppShell`, `AdminShell`), Shared cards (`CourseRowCard`, `StudyGroupCard`, `ProjectGroupCard`, ...), Landing Page (`/`), Dashboard shell, và `docs/team/handoffs/02-component-contract.md`.
- **Member 03:** Courses CSV/XLSX 8-step parser & CLI importer (`scripts/import-courses/import.ts`), `[DEMO]` fixture (`data/demo_courses_sample.csv`), `CourseImportWizard`, Study Groups, Project Groups, Recruitment, Explainable Recommendation engine (2:1 weights), các route `/courses/*`, `/study-groups/*`, `/projects/*`, `/recruitment`, `/my-groups`, cùng 24 unit/integration tests.
- **Member 04:** Chat Realtime (optimistic UI + `client_message_id` idempotency + cursor pagination), Notifications Realtime, Admin Dashboard (`/admin/*`), Reports & Moderation logs, SQL RLS suite (`supabase/tests/rls_and_business_logic.sql`), Vitest/Playwright/CI configs, README, LICENSE, `docs/deployment.md`, Playwright E2E tests và 26 ảnh chụp thực tế.

## Giai đoạn 3 & 4 — Tích hợp, Kiểm thử & Bàn giao Local (DONE)
- Tích hợp `src/app/(app)/dashboard/page.tsx` với các query thực tế (`getRecommendedProjectGroups`, `listCourses`, `listMyProjectGroups`, `listMyStudyGroups`).
- Chạy kiểm tra bảo mật tĩnh (0 client service-role leaks, 0 `dangerouslySetInnerHTML`, 0 emojis, 0 `any`).
- Xác nhận pass toàn bộ: `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:unit` (8 files / 38 tests passed), `npm run build` (30 routes + Proxy built), `npm run test:e2e` (13 passed, 2 skipped có điều kiện `E2E_SUPABASE_ENABLED`, 0 failed).
- Tạo đủ 4 báo cáo thành viên và `docs/reports/final-acceptance.md`.

## Giai đoạn 5 & 6 — Live DB & Preview/Production Deploy (BLOCKED)
- Chờ chủ dự án cung cấp `data/unimate_hutech_cntt_courses.csv` (`BLK-01`), thông tin kết nối Supabase (`BLK-02`), GitHub remote (`BLK-03`) và quyền Vercel (`BLK-04`).
