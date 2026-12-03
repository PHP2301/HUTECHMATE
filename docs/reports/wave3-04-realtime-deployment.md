# Wave 3 Report — Member 04: Realtime, GitHub Actions CI, RLS SQL Hardening & Deployment

Ngày lập: 2026-12-03
Phạm vi phụ trách: Khắc phục GitHub Actions CI cho Git SHA-256, bổ sung assertion bảo mật Wave 3 vào `supabase/tests/rls_and_business_logic.sql`, nâng cấp E2E Realtime đa ngữ cảnh (`tests/e2e/live-supabase.spec.ts`), chẩn đoán Vercel CLI & kiểm toán secret/PII trong lịch sử Git.

---

## 1. Khắc phục GitHub Actions CI cho Repository SHA-256

- **Nguyên nhân thất bại ở Run `47095811078`:**
  - Repository `PHP2301/HUTECHMATE` sử dụng định dạng đối tượng Git **SHA-256**.
  - Bước 2 (`Checkout repository`) dùng `actions/checkout@v4` thất bại với lỗi `mismatched algorithms: client sha1; server sha256`.
- **Khắc phục trong [ci.yml](file:///d:/PTPMMNM/.github/workflows/ci.yml):**
  - Nâng cấp `actions/checkout@v4` lên `actions/checkout@v5`.
  - Bổ sung `env: { GIT_DEFAULT_HASH: sha256 }` ở cấp job `quality-and-build`.
  - Giữ nguyên toàn bộ chuỗi kiểm tra: `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`.
- **Trạng thái CI Live (`BLK-03`):**
  - Cấu hình sửa lỗi đã sẵn sàng trong workspace; URL run xanh thực tế trên GitHub Actions sẽ được ghi nhận sau khi Member 01 commit và push thay đổi Wave 3 lên nhánh `main`.

---

## 2. Kiểm thử SQL RLS & Bảo mật Wave 3 (`supabase/tests/rls_and_business_logic.sql`)

Đã bổ sung các assertion phủ định (negative assertions) kiểm chứng trực tiếp migration [202612030009_wave3_security_hardening.sql](file:///d:/PTPMMNM/supabase/migrations/202612030009_wave3_security_hardening.sql) trong giao dịch an toàn `BEGIN; ... ROLLBACK;` tại [rls_and_business_logic.sql](file:///d:/PTPMMNM/supabase/tests/rls_and_business_logic.sql):

1. **Chặn tự duyệt nội dung qua Data API (`FORBIDDEN_SELF_MODERATION`, `FORBIDDEN_MODERATION_FIELD`):**
   - Sinh viên A cố `UPDATE moderation_status = 'approved'` trên `study_groups`, `project_groups`, `recruitment_posts` đang `pending`, hoặc sửa `moderated_by` đều bị trigger chặn.
2. **Tự động đưa về `pending` khi sửa nội dung quan trọng sau khi đã duyệt:**
   - Sinh viên A sửa `description` (nhóm học vượt), `summary` (nhóm đồ án), hoặc `content` (bài tuyển thành viên) khi bản ghi đang `approved` -> `moderation_status` tự động chuyển về `'pending'`.
3. **Chặn requester tự duyệt `contact_requests`:**
   - Sinh viên A (người gửi lời mời) cố `UPDATE status = 'accepted'` trực tiếp trên `contact_requests` bị RLS từ chối (`insufficient_privilege`) và `status` giữ nguyên `'pending'` cho đến khi recipient gọi RPC `accept_contact_request`.
4. **Chặn truy vấn chéo người dùng (IDOR) trên `get_recommended_project_groups`:**
   - Sinh viên A gọi `get_recommended_project_groups(v_student_b, ...)` bị từ chối với lỗi `FORBIDDEN`; gọi cho chính mình (`v_student_a`) thành công.
- **Trạng thái chạy thực tế (`BLK-02`):** **BLOCKED** — chưa thể chạy trên PostgreSQL live do chưa có `.env.local` (Supabase URL/keys) và Docker Desktop daemon đang tắt.

---

## 3. Nâng cấp Live Realtime E2E (`tests/e2e/live-supabase.spec.ts`)

- Toàn bộ suite trong [live-supabase.spec.ts](file:///d:/PTPMMNM/tests/e2e/live-supabase.spec.ts) tiếp tục được gate bằng `process.env.E2E_SUPABASE_ENABLED === "true"`.
- Đã bổ sung kịch bản **Multi-Context Realtime Chat** sử dụng 2 `browser.newContext()` song song cho `Student A` (`E2E_STUDENT_A_EMAIL`/`PASSWORD`) và `Student B` (`E2E_STUDENT_B_EMAIL`/`PASSWORD`):
  - Tự động chấp nhận lời mời kết nối đang chờ (nếu có) hoặc mở hội thoại chung qua `/messages`.
  - `Student A` gửi tin nhắn mới -> kiểm tra hiển thị duy nhất 1 lần ở `Student A` và xuất hiện realtime trên ngữ cảnh `Student B` không cần reload.
  - `Student B` thực hiện `page.reload()` -> xác nhận tin nhắn được lưu bền vững từ PostgreSQL và không trùng lặp.
  - Kiểm tra điều hướng `/notifications` (nút đánh dấu đã đọc), `/courses`, `/projects`, `/my-groups`, và `/admin/*`.
- **Kết quả chạy thực tế khi chưa bật Supabase live:**
  - `npx playwright test tests/e2e/live-supabase.spec.ts` -> **3 skipped, 0 failed** (`BLK-02`: `E2E_SUPABASE_ENABLED !== "true"`).

---

## 4. Chẩn đoán Vercel CLI (`BLK-04`) & Kiểm toán Secret/PII trong Git

### 4.1 Chẩn đoán Vercel CLI (Read-only)
- Lệnh `vercel whoami` (bản cài global `Vercel CLI 50.39.0`) thất bại với lỗi:
  `Error: Cannot find module '@vercel/python-analysis'` tại `C:\Users\ACER\AppData\Roaming\npm\node_modules\vercel\node_modules\@vercel\build-utils\dist\index.js`.
- Kiểm tra thư mục `C:\Users\ACER\AppData\Roaming\npm\node_modules\vercel\node_modules\@vercel` xác nhận thiếu hoàn toàn gói `python-analysis` trong bản cài global `50.39.0`.
- Kiểm tra `npx --yes vercel@latest --version` (không thêm vào `package.json`) trả về `Vercel CLI 68.4.0 (native)` thành công; `npx --yes vercel@latest whoami` trả về `> Logged out.` (xác nhận `BLK-04`: chưa đăng nhập/liên kết tài khoản Vercel).
- Đã cập nhật hướng dẫn kết nối GitHub qua Vercel Dashboard, lưu ý dùng `npx --yes vercel@latest`, và cấu hình SHA-256 CI trong [deployment.md](file:///d:/PTPMMNM/docs/deployment.md).

### 4.2 Kiểm toán Secret & Dữ liệu Nhạy cảm trong Git History
- `git log --all --stat -- .env.local`: Không có kết quả (`.env.local` chưa từng được commit).
- `git ls-files "*env*"`: Chỉ có `.env.example` và `src/lib/supabase/env.ts`.
- `git grep -n -E "(eyJhbGciOi|sb_secret_|sbp_[a-zA-Z0-9]|ghp_[a-zA-Z0-9]|github_pat_|vercel_)"`: Không phát hiện secret/token (`NO_SECRET_MATCHES`).
- Kiểm tra danh sách file CSV/dữ liệu (`git ls-files`): Chỉ có `data/demo_courses_sample.csv`; không có bảng điểm cá nhân, GPA, hay lịch sử tin nhắn thật trong Git.

---

## 5. Kết quả Kiểm thử Cục bộ (Observed After Final Edits)

| Kiểm tra | Lệnh thực thi | Kết quả quan sát |
|---|---|---|
| TypeScript Strict | `npm run typecheck` | **PASS** (0 errors) |
| ESLint (`tests/e2e`) | `npx eslint tests/e2e` | **PASS** (0 errors, 0 warnings) |
| Vitest Unit & Integration | `npm run test:unit` | **PASS** (8/8 files, 38/38 tests passed) |
| Live Supabase E2E | `npx playwright test tests/e2e/live-supabase.spec.ts` | **3 skipped** (`BLK-02`: `E2E_SUPABASE_ENABLED !== "true"`) |
| Vercel CLI Check | `npx --yes vercel@latest --version` | **PASS** (`Vercel CLI 68.4.0 (native)`, `whoami`: `Logged out`) |
