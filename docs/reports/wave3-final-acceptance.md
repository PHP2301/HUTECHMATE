# UniMate — Báo cáo Nghiệm thu Wave 3 (Final Wave 3 Acceptance Report)

> **Nguyên tắc báo cáo:** Mọi số liệu, kết quả lệnh kiểm thử, điểm Lighthouse và trạng thái CI/Deployment dưới đây đều được ghi nhận từ thực thi trực tiếp trên `d:\PTPMMNM` và GitHub API. Không suy đoán hoặc gộp trạng thái Local với Live/Preview/Production.

---

## 1. Thông tin Đội ngũ & Nhánh Wave 3
- **Member 01 — Tech Lead & Backend Engineer** (`release/wave3-backend-security`): [wave3-01-live-backend-security.md](./wave3-01-live-backend-security.md)
- **Member 02 — UI/UX & Frontend Engineer** (`release/wave3-ui-acceptance`): [wave3-02-ui-acceptance.md](./wave3-02-ui-acceptance.md)
- **Member 03 — Full-stack & Recommendation Engineer** (`release/wave3-business-data`): [wave3-03-data-business-acceptance.md](./wave3-03-data-business-acceptance.md)
- **Member 04 — Realtime, QA & DevOps Engineer** (`release/wave3-realtime-deployment`): [wave3-04-realtime-deployment.md](./wave3-04-realtime-deployment.md)
- **GitHub Repository:** https://github.com/PHP2301/HUTECHMATE (SHA-256 object format)

---

## 2. Những Cải tiến & Bản vá Quan trọng Hoàn thành trong Wave 3
1. **Bảo mật RLS, Trigger & `SECURITY DEFINER` (`supabase/migrations/202612030009_wave3_security_hardening.sql` — tổng cộng 9 migrations):**
   - Chặn non-admin tự duyệt (`moderation_status = 'approved'`) hoặc sửa `moderated_by`/`moderated_at`/`rejection_reason` qua Supabase Data API trực tiếp trên `study_groups`, `project_groups`, `recruitment_posts`.
   - Mở rộng trigger duyệt lại (`pending`) khi sửa các trường nội dung quan trọng (`title`, `description`/`summary`/`content`, `course_id`, `term_id`, `demand_reason`, `project_type`, `major_id`).
   - Tách quyền `contact_requests_update` (requester chỉ được `cancelled`, recipient chỉ được `rejected`; chấp nhận bắt buộc qua RPC `accept_contact_request`).
   - Chặn IDOR trên `get_recommended_project_groups(p_user_id)` bằng kiểm tra `v_target <> v_caller AND NOT public.is_admin(v_caller)`.
   - Bổ sung script kiểm tra hạ tầng live [scripts/verify-supabase-live.ts](file:///d:/PTPMMNM/scripts/verify-supabase-live.ts) và các test phủ định tương ứng trong [supabase/tests/rls_and_business_logic.sql](file:///d:/PTPMMNM/supabase/tests/rls_and_business_logic.sql).
2. **UI/UX & Animation Polish:**
   - Khóa tối đa 2 dòng (`line-clamp-2` + `title={course.name}`) cho tên học phần dài trên `CourseRowCard`, chuẩn hóa nhãn hành động tiếng Việt ngắn gọn (`Xem nhóm`, `Tạo nhóm`, `Tìm nhóm đồ án`).
   - Bổ sung `@utility message-in` (160ms, `transform`/`opacity`), hiệu ứng thoát toast `motion-safe:slide-out`, đảm bảo đủ 14 hiệu ứng tôn trọng `prefers-reduced-motion` và touch target >= 44px trên mobile.
3. **Kiểm định 58 Học phần & Recommendation Parity:**
   - Thêm `verifyHutech58CourseChecklist` & cờ `--verify-hutech58` kiểm tra đủ 8 tiêu chí định lượng (58 môn, 58 mã duy nhất, 155 TC, 150 TC ngoài GDTC/GDQP, 5 TC GDTC, 4 môn GDQP 0 TC, `CMP436`=3 TC, `CMP497`=12 TC).
   - Bổ sung `filterEligibleRecommendedGroups` và kiểm thử đủ 10 kịch bản Recommendation (Section 5.5).
4. **Sửa lỗi GitHub Actions CI trên Repo SHA-256 & Nâng cấp Live E2E:**
   - Xác định nguyên nhân Run `47095811078` thất bại tại `Checkout repository` (`actions/checkout@v4` lỗi `client sha1; server sha256`), nâng cấp `.github/workflows/ci.yml` lên `actions/checkout@v5` + `GIT_DEFAULT_HASH: sha256`.
   - Nâng cấp `tests/e2e/live-supabase.spec.ts` với kiểm thử Realtime Chat 2 browser context độc lập (`Student A` & `Student B`).
   - Chẩn đoán Vercel CLI: global `vercel@50.39.0` thiếu `@vercel/python-analysis`; `npx --yes vercel@latest` (`68.4.0`) chạy sạch (`Logged out`).

---

## 3. Kết quả Kiểm thử Thực tế (Wave 3 Integration Gate)

| Kiểm tra | Lệnh thực thi | PASS / FAIL / SKIP | Chi tiết |
|---|---|---|---|
| ESLint | `npm run lint` | **PASS** (0 errors) | Toàn bộ source & tests |
| TypeScript strict | `npm run typecheck` | **PASS** (0 errors) | `tsc --noEmit` |
| Unit & Integration Tests | `npm run test:unit` | **39 PASS / 0 FAIL / 0 SKIP** | 8 test files (bao gồm 8 tests parser/58-checklist, 8 tests recommendation 10 kịch bản, 6 security, 5 chat, 4 study-groups, 3 project-groups, 3 moderation/admin, 2 matching integration) |
| Production Build | `npm run build` | **PASS** | 30 App Router routes + `Proxy` |
| Playwright E2E (Local Production) | `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3015 npm run test:e2e` | **13 PASS / 0 FAIL / 3 SKIP** | 3 test skip thuộc `live-supabase.spec.ts` do `BLK-02` (`E2E_SUPABASE_ENABLED !== "true"`). Đủ 6 viewports (`1920x1080`, `1440x900`, `1280x800`, `768x1024`, `390x844`, `360x800`), 0 console error, 0 overflow ngang, `prefers-reduced-motion`, XSS & open-redirect guard. |
| Git History Secret & PII Audit | `git log` / `git grep` | **PASS** | 0 `.env.local`, 0 token/secret, 0 điểm số cá nhân, 0 dữ liệu chat thật |
| SQL RLS Suite Live (`rls_and_business_logic.sql`) | Chưa chạy trên Postgres live | **SKIPPED (`BLK-02`)** | Chờ Docker Desktop chạy hoặc kết nối Supabase thật |

---

## 4. Kết quả Đo Lighthouse Thực tế (Local `next start`, Chrome Headless)

Môi trường đo: `http://127.0.0.1:3016` (Next.js production build `next start`), `lighthouse@13.7.0`, Chrome headless trên Windows.

| Route | Performance | Accessibility | Best Practices | SEO | Đánh giá so với mục tiêu |
|---|---|---|---|---|---|
| `/` (Landing Page) | **98** | **98** | **96** | **91** | **ĐẠT** tất cả 4 chỉ số (`>=90 / >=95 / >=95 / >=90`) |
| `/courses` | **93** | **92** | **96** | **91** | Performance/BP/SEO đạt; Accessibility `92` (dưới ngưỡng 95 — cần kiểm tra contrast/label chi tiết khi có dữ liệu 58 môn thật) |
| `/login` | **95** | **98** | **96** | **91** | **ĐẠT** tất cả 4 chỉ số |

---

## 5. Trạng thái GitHub Actions, Database, Vercel & Blockers

- **Số lượng SQL migrations:** `9` (`202612030001`..`202612030009`).
- **Số lượng học phần thật trong DB:** `0` (`BLK-01` & `BLK-02` đang mở; `data/unimate_hutech_cntt_courses.csv` chưa có trong `d:\PTPMMNM\data\`).
- **Ảnh chụp giao diện thực tế:** `26` ảnh PNG tại `docs/reports/screenshots/` (đã chạy lại thành công trong Wave 3 E2E).
- **GitHub Actions Workflow Run URL (ĐÃ XÁC MINH THỰC TẾ):** https://github.com/PHP2301/HUTECHMATE/actions/runs/47098448990 — `status: completed`, `conclusion: success` (Commit `4bc529fd301b1bf34e145c59c0cfdea6ecd1cec6c60a32744204a74656c63683`; toàn bộ 8 bước Checkout, Setup Node 24, `npm ci`, ESLint, Typecheck, Vitest, Build đều `success`).
- **Vercel Preview URL:** Chưa có (`BLK-04` — `npx --yes vercel@latest whoami` trả về `Logged out`).

### Danh sách Blocker & Trạng thái Đóng Blocker

| Mã | Trạng thái | Thao tác cần chủ dự án thực hiện / Bằng chứng đóng |
|---|---|---|
| **BLK-01** | **OPEN** | Đặt tập tin `data/unimate_hutech_cntt_courses.csv` (58 học phần HUTECH CNTT) vào `d:\PTPMMNM\data\`. |
| **BLK-02** | **OPEN** | Tạo `.env.local` với `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (hoặc bật Docker Desktop để chạy Supabase Local) để đẩy 9 migrations, chạy `rls_and_business_logic.sql` và `E2E_SUPABASE_ENABLED=true npm run test:e2e`. |
| **BLK-03** | **CLOSED** | Đã đóng với bằng chứng thật: https://github.com/PHP2301/HUTECHMATE/actions/runs/47098448990 (`conclusion: success`). |
| **BLK-04** | **OPEN** | Đăng nhập Vercel (`npx vercel login`) hoặc kết nối repo `PHP2301/HUTECHMATE` trên Vercel Dashboard và thêm biến môi trường Preview. |
| **BLK-05** | **OPEN** | Cấu hình Custom SMTP trong Supabase Auth trước khi mở đăng ký công khai trên Production. |
