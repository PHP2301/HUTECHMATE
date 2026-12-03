# UniMate — Bảng Nhiệm vụ Đội ngũ (Task Board)

**Trạng thái chuẩn:** `BACKLOG` | `READY` | `IN_PROGRESS` | `REVIEW` | `BLOCKED` | `DONE`

| Mã | Nhiệm vụ | Phụ trách | Ưu tiên | Điều kiện tiên quyết | Trạng thái | Tiêu chí nghiệm thu |
|---|---|---|---|---|---|---|
| T-001 | Khảo sát workspace, CLI, versions & Git init | Member 01 | P0 | — | DONE | Xác nhận Node/npm/Git/Docker/Vercel/CSV, khởi tạo Git `main` |
| T-002 | Cấu hình Next.js 16, TS strict, Tailwind v4, ESLint, `.env.example` | Member 01 | P0 | T-001 | IN_PROGRESS | `package.json`, `tsconfig.json`, `next.config.ts`, cài đặt thành công |
| T-003 | Thiết lập tài liệu quản lý đội ngũ (`docs/team/*`) | Member 01 | P0 | T-001 | IN_PROGRESS | Đủ 7 file bắt buộc trong `docs/team/` |
| T-004 | Thiết kế ERD & 8 SQL migrations + RLS + RPCs | Member 01 | P0 | T-003 | READY | 8 file SQL chuẩn syntax, bật RLS 100% bảng, có `credits >= 0` |
| T-005 | Xây dựng Supabase SSR/browser/admin clients & `proxy.ts` | Member 01 | P0 | T-002 | READY | Xác minh `getUser()` phía server, không lộ secret key phía client |
| T-006 | Xây dựng Auth & Profile module + Privacy/Terms + Unit tests | Member 01 | P0 | T-004, T-005 | BACKLOG | Đăng ký/đăng nhập/quên MK/onboarding/chỉnh sửa hồ sơ, không sửa được `role` |
| T-007 | Thiết kế Design System tokens, motion CSS & shadcn/ui primitives | Member 02 | P0 | T-002 | READY | Đúng bảng màu Light Mode, `Be Vietnam Pro`, reduced-motion, zero ban violations |
| T-008 | Xây dựng Layout shells (PublicHeader, AppSidebar, MobileNav, AdminShell) | Member 02 | P0 | T-007 | BACKLOG | Responsive 6 kích thước, không overflow ngang, keyboard focus rõ ràng |
| T-009 | Xây dựng Landing Page (`/`) & Dashboard shell (`/dashboard`) | Member 02 | P0 | T-008 | BACKLOG | Đúng copy hero, preview UI tự dựng, < 4 mục mỗi khu vực dashboard |
| T-010 | Bàn giao Component Contract (`02-component-contract.md`) | Member 02 | P0 | T-007, T-008 | BACKLOG | Member 03 & 04 dùng được ngay các UI primitives & cards |
| T-011 | Xây dựng Course CSV/XLSX parser 8 bước & CLI importer | Member 03 | P0 | T-004, T-005 | READY | Hỗ trợ 0 tín chỉ, phát hiện trùng, từ chối cột điểm cá nhân, UPSERT idempotent |
| T-012 | Tích hợp Study Groups (học vượt/học lại/cải thiện) & RPC lock | Member 03 | P0 | T-004, T-011 | BACKLOG | Chọn môn từ DB, CMP436/497 điều hướng sang Đồ án, đếm sĩ số từ DB |
| T-013 | Tích hợp Project Groups, Recruitment Posts & Join Requests | Member 03 | P0 | T-004, T-010 | BACKLOG | Giao dịch duyệt đơn, khóa tuyển khi đủ người, chuyển quyền trưởng nhóm |
| T-014 | Triển khai thuật toán Recommendation & Unit/Integration tests | Member 03 | P0 | T-004, T-013 | BACKLOG | Đủ 6 test case công thức 2:1, `NULL` -> "Chưa đủ dữ liệu", parity với SQL |
| T-015 | Hoàn thiện các route `/courses`, `/study-groups/*`, `/projects/*`, `/recruitment`, `/my-groups` | Member 03 | P0 | T-010..T-014 | BACKLOG | UI tối giản đúng yêu cầu 58 môn, tìm kiếm tiếng Việt không dấu |
| T-016 | Thiết lập Vitest, Playwright, GitHub Actions CI, README, LICENSE | Member 04 | P0 | T-002 | READY | Workflow CI chạy lint, typecheck, unit test, build |
| T-017 | Xây dựng Chat Realtime (riêng + nhóm) & Contact Requests | Member 04 | P0 | T-004, T-005, T-010 | BACKLOG | `client_message_id` idempotent, cursor pagination, optimistic UI, thu hồi quyền khi rời nhóm |
| T-018 | Xây dựng Notifications Realtime & Reports/Moderation | Member 04 | P0 | T-004, T-010 | BACKLOG | Thông báo theo đối tượng nhận, báo cáo vi phạm, log kiểm duyệt |
| T-019 | Xây dựng Admin Dashboard (`/admin/*`: approvals, courses, users, reports) | Member 04 | P0 | T-010, T-011, T-018 | BACKLOG | Duyệt/từ chối kèm lý do bắt buộc, import wizard 8 bước, quản lý kỹ năng/môn |
| T-020 | Viết SQL RLS tests (`supabase/tests/`) & Playwright E2E + Responsive + Screenshots | Member 04 | P0 | T-006..T-019 | BACKLOG | Kiểm tra 35 kịch bản & 12 tiêu chí môn học, 6 viewport, 0 lỗi console, chụp ảnh thực tế |
| T-021 | Tích hợp Dashboard với dữ liệu thực, static security/design audit & merge Git branches | Member 01 | P0 | T-006..T-020 | BACKLOG | `lint`, `typecheck`, `test:unit`, `build`, `test:e2e` đều pass |
| T-022 | Tổng hợp 4 báo cáo thành viên & `final-acceptance.md` | Member 01 | P0 | T-021 | BACKLOG | Phân tách rõ nghiệm thu Local vs Live/Preview/58-course CSV blockers |
| T-023 | Import file thực tế `data/unimate_hutech_cntt_courses.csv` (58 môn) | Member 03/01 | P0 | BLK-01 | BLOCKED | Chờ chủ dự án cung cấp file CSV vào `data/` |
| T-024 | Đẩy migrations lên Supabase thật & chạy RLS/E2E live | Member 01/04 | P0 | BLK-02 | BLOCKED | Chờ Docker Desktop chạy hoặc cung cấp Supabase URL/keys |
| T-025 | Deploy Vercel Preview & Production | Member 04 | P1 | BLK-03, BLK-04 | BLOCKED | Chờ GitHub repo & Vercel credentials |
