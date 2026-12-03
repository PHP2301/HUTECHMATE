# Wave 3 Report — Member 01: Supabase Live, Backend & Security

## 1. Kiểm tra Môi trường (Không in giá trị secret)

| Thành phần | Trạng thái quan sát | Ghi chú |
|---|---|---|
| Node.js / npm | `v26.13.0` / `11.6.2` | Hoạt động bình thường |
| Git | `2.55.0` (SHA-256) | `origin` = `https://github.com/PHP2301/HUTECHMATE.git` |
| Docker Desktop | `Docker Desktop.exe` có mặt tại `AppData\Local\Programs\DockerDesktop`, nhưng daemon đang tắt | Không thể chạy `supabase start` cho đến khi chủ dự án bật Docker Desktop |
| Supabase CLI | Chưa cài toàn cục; chưa có `~/.supabase/access-token` | Có thể chạy qua `npx supabase` sau khi đăng nhập |
| `.env.example` | Đầy đủ biến mẫu | Không chứa giá trị thật |
| `.env.local` | **Chưa tồn tại** (`BLK-02`) | Cần chủ dự án tạo `.env.local` với các biến bên dưới |

### Danh sách biến môi trường còn thiếu cho Live Supabase (`.env.local` & Vercel Preview)
1. `NEXT_PUBLIC_SUPABASE_URL` — Project URL từ Supabase Dashboard -> Project Settings -> API
2. `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Publishable / Anon public key
3. `SUPABASE_SERVICE_ROLE_KEY` — Secret key **chỉ cấu hình phía server** (Vercel Server/Preview env & `.env.local`), tuyệt đối không prefix `NEXT_PUBLIC_`
4. `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` (local) hoặc URL Preview/Production tương ứng
5. `ALLOWED_STUDENT_EMAIL_DOMAINS` — Tùy chọn (để trống nếu chưa giới hạn tên miền email trường)
6. Biến kiểm thử Live E2E (chỉ trên môi trường test/staging, không chạy trên Production): `E2E_SUPABASE_ENABLED=true`, `E2E_STUDENT_A_EMAIL`, `E2E_STUDENT_A_PASSWORD`, `E2E_STUDENT_B_EMAIL`, `E2E_STUDENT_B_PASSWORD`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`

---

## 2. Kiểm toán Bảo mật RLS, Trigger & SECURITY DEFINER (Wave 3 Audit)

Trong quá trình kiểm toán chuyên sâu 8 migration Wave 1–2 trước khi kết nối Supabase Live, Member 01 đã phát hiện và khắc phục **4 lỗ hổng bảo mật cấp cao** bằng migration bổ sung có thứ tự [202612030009_wave3_security_hardening.sql](file:///d:/PTPMMNM/supabase/migrations/202612030009_wave3_security_hardening.sql) (không sửa 8 migration trước đó):

1. **Chặn tự duyệt nội dung qua Supabase Data API (`FORBIDDEN_SELF_MODERATION`):**
   - Trước Wave 3: Policy `UPDATE` cho creator/leader trên `study_groups`, `project_groups`, `recruitment_posts` cho phép sửa hàng của mình mà chưa chặn ghi đè `moderation_status = 'approved'` hay `moderated_by`/`moderated_at`.
   - Khắc phục: Trigger `guard_study_group_update`, `guard_project_group_update`, `guard_recruitment_post_update` chặn mọi non-admin thay đổi `moderation_status` (trừ nộp lại `rejected -> pending`) hoặc các trường kiểm duyệt.
2. **Mở rộng cơ chế duyệt lại khi sửa nội dung quan trọng:**
   - Trước Wave 3: Chỉ kiểm tra thay đổi `title`.
   - Khắc phục: Kiểm tra đầy đủ `title`, `description` / `summary` / `content`, `course_id`, `term_id`, `demand_reason`, `project_type`, `major_id` — nếu sửa khi đã `approved` sẽ tự động chuyển về `pending`.
3. **Chặn requester tự chấp nhận `contact_requests` qua Data API:**
   - Tách `contact_requests_update` thành `contact_requests_requester_cancel` (chỉ `pending -> cancelled`) và `contact_requests_recipient_reject` (chỉ `pending -> rejected`). Hành động chấp nhận bắt buộc đi qua RPC `accept_contact_request`.
4. **Chặn truy vấn chéo người dùng (IDOR) trên `get_recommended_project_groups`:**
   - Hàm `SECURITY DEFINER` nay kiểm tra `IF v_target <> v_caller AND NOT public.is_admin(v_caller) THEN RAISE EXCEPTION 'FORBIDDEN';`.

### Kiểm tra Auth Callback & Server Actions
- [src/app/auth/callback/route.ts](file:///d:/PTPMMNM/src/app/auth/callback/route.ts) sử dụng `sanitizeRedirectPath` chặn mọi URL tuyệt đối (`https://...`), protocol-relative (`//...`) hoặc backslash (`/\...`).
- [src/lib/auth/session.ts](file:///d:/PTPMMNM/src/lib/auth/session.ts) và [src/lib/supabase/session-proxy.ts](file:///d:/PTPMMNM/src/lib/supabase/session-proxy.ts) xác minh phiên bằng `supabase.auth.getUser()` phía server, không tin cậy session cookie chưa xác thực.
- [scripts/verify-supabase-live.ts](file:///d:/PTPMMNM/scripts/verify-supabase-live.ts) đã được chuẩn bị để xác minh trực tiếp 13 bảng chính và kiểm tra quyền từ chối `anon` trên `profile_private`, `moderation_logs`, `messages`, `notifications` ngay khi có `.env.local`.

---

## 3. Cấu hình Auth Redirect URLs & Blocker SMTP (`BLK-05`)
- **Auth Site URL / Redirect URLs cần cấu hình trong Supabase Dashboard -> Authentication -> URL Configuration:**
  - Local: `http://localhost:3000/auth/callback`
  - Preview: `https://<vercel-preview-domain>/auth/callback` (hoặc wildcard `https://*-<team>.vercel.app/auth/callback`)
  - Production: `https://<production-domain>/auth/callback`
- **SMTP Blocker (`BLK-05`):** Supabase mặc định chỉ cấp SMTP thử nghiệm giới hạn thấp (dễ bị rate-limit/chặn khi nhiều sinh viên đăng ký hoặc quên mật khẩu). **Không tắt xác minh email trên Production**; cần cấu hình Custom SMTP trước khi mở đăng ký công khai.

## 4. Trạng thái Blocker Member 01
- **Static & Code Security Hardening:** **DONE** (9 migrations, 0 service-role leak phía client, 4 lỗ hổng RLS/trigger đã đóng).
- **Supabase Local / Live Migration Push & Live RLS Test (`BLK-02`):** **OPEN** — chờ chủ dự án cung cấp `.env.local` (Supabase Project URL + keys) hoặc bật Docker Desktop.
