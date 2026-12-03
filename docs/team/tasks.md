# UniMate — Bảng Nhiệm vụ Đội ngũ (Task Board)

**Trạng thái chuẩn:** `BACKLOG` | `READY` | `IN_PROGRESS` | `REVIEW` | `BLOCKED` | `DONE`

| Mã | Nhiệm vụ | Phụ trách | Ưu tiên | Điều kiện tiên quyết | Trạng thái | Tiêu chí nghiệm thu |
|---|---|---|---|---|---|---|
| T-001 | Khảo sát workspace, CLI, versions & Git init | Member 01 | P0 | — | DONE | Xác nhận Node/npm/Git/Docker/Vercel/CSV, khởi tạo Git `main` |
| T-002 | Cấu hình Next.js 16, TS strict, Tailwind v4, ESLint, `.env.example` | Member 01 | P0 | T-001 | DONE | `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs` chạy sạch |
| T-003 | Thiết lập tài liệu quản lý đội ngũ (`docs/team/*`) | Member 01 | P0 | T-001 | DONE | Đủ 7 file bắt buộc và handoffs trong `docs/team/` |
| T-004 | Thiết kế ERD & 8 SQL migrations + RLS + RPCs | Member 01 | P0 | T-003 | DONE | 8 file SQL chuẩn, bật RLS 100% bảng, hỗ trợ `credits >= 0`, `FOR UPDATE` locks |
| T-005 | Xây dựng Supabase SSR/browser/admin clients & `src/proxy.ts` | Member 01 | P0 | T-002 | DONE | Xác minh `getUser()` phía server, không lộ secret key phía client |
| T-006 | Xây dựng Auth & Profile module + Privacy/Terms + Unit tests | Member 01 | P0 | T-004, T-005 | DONE | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/onboarding`, `/profile`, `/settings`, 6 unit tests pass |
| T-007 | Thiết kế Design System tokens, motion CSS & shadcn/ui primitives | Member 02 | P0 | T-002 | DONE | Đúng bảng màu Light Mode, `Be Vietnam Pro`, reduced-motion, 0 vi phạm design bans |
| T-008 | Xây dựng Layout shells (PublicHeader, AppSidebar, MobileNav, AdminShell) | Member 02 | P0 | T-007 | DONE | Responsive 6 kích thước, không overflow ngang, touch target >=44px |
| T-009 | Xây dựng Landing Page (`/`) & Dashboard shell (`/dashboard`) | Member 02 | P0 | T-008 | DONE | Đúng copy hero, preview UI tự dựng, không có số liệu giả |
| T-010 | Bàn giao Component Contract (`02-component-contract.md`) | Member 02 | P0 | T-007, T-008 | DONE | Member 03 & 04 tiêu thụ chuẩn xác trong Wave 2 |
| T-011 | Xây dựng Course CSV/XLSX parser 8 bước & CLI importer | Member 03 | P0 | T-004, T-005 | DONE | Hỗ trợ 0 tín chỉ, phát hiện trùng, từ chối cột điểm cá nhân, UPSERT idempotent |
| T-012 | Tích hợp Study Groups (học vượt/học lại/cải thiện) & RPC lock | Member 03 | P0 | T-004, T-011 | DONE | Chọn môn từ DB, CMP436/CMP497 điều hướng sang Đồ án, đếm sĩ số từ DB |
| T-013 | Tích hợp Project Groups, Recruitment Posts & Join Requests | Member 03 | P0 | T-004, T-010 | DONE | Giao dịch duyệt đơn, khóa tuyển khi đủ người, chuyển quyền trưởng nhóm |
| T-014 | Triển khai thuật toán Recommendation & Unit/Integration tests | Member 03 | P0 | T-004, T-013 | DONE | Đủ 7 unit tests + 4 integration tests công thức 2:1, `NULL` -> "Chưa đủ dữ liệu" |
| T-015 | Hoàn thiện các route `/courses`, `/study-groups/*`, `/projects/*`, `/recruitment`, `/my-groups` | Member 03 | P0 | T-010..T-014 | DONE | UI tối giản đúng yêu cầu, tìm kiếm tiếng Việt không dấu |
| T-016 | Thiết lập Vitest, Playwright, GitHub Actions CI, README, LICENSE | Member 04 | P0 | T-002 | DONE | Workflow CI chạy lint, typecheck, unit test, build |
| T-017 | Xây dựng Chat Realtime (riêng + nhóm) & Contact Requests | Member 04 | P0 | T-004, T-005, T-010 | DONE | `client_message_id` idempotent, cursor pagination, optimistic UI, 5 unit tests pass |
| T-018 | Xây dựng Notifications Realtime & Reports/Moderation | Member 04 | P0 | T-004, T-010 | DONE | Thông báo theo đối tượng nhận, báo cáo vi phạm, log kiểm duyệt |
| T-019 | Xây dựng Admin Dashboard (`/admin/*`: approvals, courses, users, reports) | Member 04 | P0 | T-010, T-011, T-018 | DONE | Duyệt/từ chối kèm lý do bắt buộc, import wizard 8 bước, quản lý kỹ năng/môn |
| T-020 | Viết SQL RLS tests (`supabase/tests/`) & Playwright E2E + Responsive + Screenshots | Member 04 | P0 | T-006..T-019 | DONE | 13 Playwright tests pass trên 6 viewports + 26 ảnh chụp thực tế; 2 live-DB tests skip có điều kiện |
| T-021 | Tích hợp Dashboard với dữ liệu thực, static security/design audit & merge Git branches | Member 01 | P0 | T-006..T-020 | DONE | `lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass toàn bộ |
| T-022 | Tổng hợp 4 báo cáo thành viên & `final-acceptance.md` | Member 01 | P0 | T-021 | DONE | Phân tách rõ nghiệm thu Local vs Live/Preview/58-course CSV blockers |
| T-023 | Import file thực tế `data/unimate_hutech_cntt_courses.csv` (58 môn) | Member 03/01 | P0 | BLK-01 | BLOCKED | Chờ chủ dự án cung cấp file CSV vào `data/` |
| T-024 | Đẩy migrations lên Supabase thật & chạy RLS/E2E live | Member 01/04 | P0 | BLK-02 | BLOCKED | Chờ Docker Desktop chạy hoặc cung cấp Supabase URL/keys |
| T-025 | Deploy Vercel Preview & Production | Member 04 | P1 | BLK-03, BLK-04 | BLOCKED | Chờ GitHub repo & Vercel credentials |
