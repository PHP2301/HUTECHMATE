# UniMate — Hướng dẫn Triển khai (Vercel Hobby + Supabase Free)

Tài liệu này mô tả quy trình triển khai UniMate lên **Vercel Hobby** và **Supabase Free**, các biến môi trường cần thiết, tối ưu tài nguyên gói miễn phí và danh sách các blocker cần xử lý trước khi lên Production.

---

## 1. Kiến trúc Triển khai

- **Web App & Server Actions:** Vercel Hobby (Next.js 16 App Router)
- **Database, Auth & Realtime:** Supabase Free (PostgreSQL 15+ với RLS, RPCs, Supabase Auth, Supabase Realtime)

---

## 2. Cấu hình Supabase Free

1. **Tạo dự án Supabase mới** (chọn Region gần người dùng Việt Nam, ví dụ: `ap-southeast-1` Singapore).
2. **Đẩy 9 migrations theo đúng thứ tự:**
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   Hoặc chạy lần lượt các file trong `supabase/migrations/202612030001_*.sql` đến `202612030009_*.sql` qua Supabase SQL Editor (bao gồm `202612030009_wave3_security_hardening.sql`).
3. **Kiểm tra Realtime Publication:**
   Migration `0007` đã thêm `public.messages` và `public.notifications` vào `supabase_realtime`. Kiểm tra trong **Database -> Publications -> supabase_realtime** để xác nhận 2 bảng này đã được bật.
4. **Cấu hình Auth URL & Redirect URLs:**
   Trong **Authentication -> URL Configuration**:
   - **Site URL:** `https://<your-vercel-domain>.vercel.app` (hoặc custom domain)
   - **Redirect URLs:**
     - `http://localhost:3000/auth/callback`
     - `https://<your-vercel-domain>.vercel.app/auth/callback`
     - `https://*-<your-vercel-team>.vercel.app/auth/callback` (cho Vercel Preview deployments)
5. **Tạo tài khoản Admin đầu tiên:**
   Đăng ký một tài khoản bình thường qua `/register`, sau đó trong Supabase SQL Editor (quyền postgres) gán quyền admin:
   ```sql
   UPDATE public.user_roles
   SET role = 'admin'
   WHERE user_id = (
     SELECT user_id FROM public.profile_private WHERE email = 'admin@example.edu.vn'
   );
   ```
6. **Chạy kiểm thử SQL RLS (tùy chọn trên môi trường staging):**
   Chạy `supabase/tests/rls_and_business_logic.sql` (được bọc trong `BEGIN; ... ROLLBACK;`). Không chạy script test khi đang có traffic production nếu chưa kiểm tra kết nối.

---

## 3. Cấu hình Vercel Hobby & GitHub Actions (SHA-256)

### 3.1 Kết nối qua Vercel Dashboard (Khuyến nghị)
1. Truy cập **Vercel Dashboard -> Add New -> Project**, chọn **Import Git Repository** và liên kết với repository `PHP2301/HUTECHMATE` (nhánh `main`).
2. Giữ nguyên cài đặt build mặc định cho Next.js:
   - **Framework Preset:** Next.js
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
3. Khai báo **Environment Variables** trong Vercel Project Settings (Production & Preview):

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có | URL dự án Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có | Anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Khuyến nghị | Chỉ đặt Server-side trên Vercel, không đánh dấu expose ra browser |
| `NEXT_PUBLIC_APP_URL` | Có | URL production (ví dụ `https://unimate.vercel.app`) |
| `ALLOWED_STUDENT_EMAIL_DOMAINS` | Tùy chọn | Ví dụ `hutech.edu.vn` nếu muốn giới hạn domain khi đăng ký |

4. **Lưu ý Vercel CLI trên máy Windows (nếu deploy bằng CLI):**
   - Bản cài global cũ `vercel@50.39.0` tại `C:\Users\ACER\AppData\Roaming\npm\node_modules\vercel` bị thiếu module `@vercel/python-analysis` nên lỗi khi chạy lệnh.
   - Nếu cần kiểm tra hoặc deploy từ CLI mà không thêm `vercel` vào `package.json`, dùng `npx --yes vercel@latest` (đã xác nhận chạy `Vercel CLI 68.4.0 (native)`), sau đó đăng nhập bằng `npx --yes vercel@latest login`.

5. **Lưu ý GitHub Actions CI cho Repo SHA-256:**
   - Repository `PHP2301/HUTECHMATE` sử dụng định dạng đối tượng Git **SHA-256**. Workflow `.github/workflows/ci.yml` đã nâng cấp lên `actions/checkout@v5` kèm `GIT_DEFAULT_HASH: sha256` để khắc phục lỗi `mismatched algorithms: client sha1; server sha256` (gặp ở Run `47095811078`).

6. **Import danh mục học phần chính thức:**
   Sau khi deploy và đăng nhập bằng tài khoản Admin, truy cập `/admin/courses` để tải lên `data/unimate_hutech_cntt_courses.csv` qua Wizard 8 bước, hoặc chạy CLI từ máy local với biến môi trường trỏ tới DB mục tiêu:
   ```bash
   npm run import:courses -- --file data/unimate_hutech_cntt_courses.csv
   ```

---

## 4. Tối ưu cho Gói Miễn phí (Vercel Hobby + Supabase Free)

1. **Giới hạn kết nối Supabase Realtime (200 concurrent connections trên Free tier):**
   - Hook `useRealtimeChat` chỉ mở 1 channel cho đúng `conversationId` đang xem và gọi `supabase.removeChannel()` ngay khi chuyển phòng hoặc unmount.
   - Hook `useRealtimeNotifications` đăng ký đúng 1 channel lọc theo `recipient_id=eq.<uid>`.
2. **Truy vấn nhẹ, không N+1:**
   - Lịch sử tin nhắn dùng keyset cursor `(created_at, id)` giới hạn 30 tin nhắn mỗi lần tải (`idx_messages_cursor`).
   - Recommendation và join/leave chạy trực tiếp trong PostgreSQL RPC thay vì tải toàn bộ bảng về Node.js.
   - Tìm kiếm học phần và bài đăng dùng cột sinh `search_text` + chỉ mục `GIN (gin_trgm_ops)`.
3. **Cold start & Bundle size (Vercel Hobby):**
   - Không cài LLM SDK hoặc thư viện nặng phía client.
   - Các Server Actions kiểm tra session qua `supabase.auth.getUser()` có `React.cache` per-request.
4. **Ngăn tự động tạm dừng Supabase Free (7 ngày không hoạt động):**
   - Với môi trường demo/đồ án, lưu ý truy cập định kỳ hoặc bật healthcheck nhẹ nếu cần giữ dự án hoạt động.

---

## 5. Checklist Blocker Trước Khi Nghiệm thu Production

| Mã Blocker | Mô tả | Cách xử lý |
|---|---|---|
| **BLK-01** | Chưa có tập tin `data/unimate_hutech_cntt_courses.csv` (58 học phần CNTT HUTECH) trong workspace | Chủ dự án bổ sung file CSV vào `data/` và import qua `/admin/courses` hoặc `npm run import:courses` |
| **BLK-02** | Chưa có thông tin dự án Supabase live (`URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`) và Docker Desktop đang tắt | Cung cấp thông tin Supabase project thật hoặc bật Docker Desktop để chạy `supabase start` & `supabase db push` |
| **BLK-03** | GitHub CI Run `47095811078` trên `PHP2301/HUTECHMATE` (repo SHA-256) lỗi checkout `@v4` | Đã sửa `.github/workflows/ci.yml` (`actions/checkout@v5` + `GIT_DEFAULT_HASH: sha256`); chờ Member 01 push lên `main` để ghi nhận run xanh |
| **BLK-04** | Chưa đăng nhập Vercel (`npx vercel@latest whoami` trả `Logged out`) & global `vercel@50.39.0` hỏng thiếu `@vercel/python-analysis` | Kết nối `PHP2301/HUTECHMATE` qua Vercel Dashboard hoặc dùng `npx --yes vercel@latest login` |
| **BLK-05** | Supabase mặc định chỉ cấp SMTP thử nghiệm giới hạn thấp | Cấu hình Custom SMTP trong Supabase Auth trước khi mở đăng ký công khai |
