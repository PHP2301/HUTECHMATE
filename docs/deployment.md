# UniMate — Hướng dẫn Triển khai (Vercel Hobby + Supabase Free)

Tài liệu này mô tả quy trình triển khai UniMate lên **Vercel Hobby** và **Supabase Free**, các biến môi trường cần thiết, tối ưu tài nguyên gói miễn phí và danh sách các blocker cần xử lý trước khi lên Production.

---

## 1. Kiến trúc Triển khai

- **Web App & Server Actions:** Vercel Hobby (Next.js 16 App Router)
- **Database, Auth & Realtime:** Supabase Free (PostgreSQL 15+ với RLS, RPCs, Supabase Auth, Supabase Realtime)

---

<a id="kiem-thu-cuc-bo"></a>
## Kiểm thử cục bộ

1. Dùng Node 24 hoặc bản tương thích, `npm ci` và PostgreSQL đủ công cụ máy chủ lẫn máy khách. Chỉ định thư mục `PG_BIN` nếu chưa có trên PATH. Trên Linux có thể dùng `export PG_BIN="$(pg_config --bindir)"`. Chạy với tài khoản thường.
2. Chạy `npm run check`, sau đó `npm run test:db`. Lệnh thứ hai tự khởi tạo cụm tạm, chạy các migration, đối chiếu 58 học phần, thực thi SQL, tạo bản sao, phục hồi vào cơ sở dữ liệu thứ hai và thử hai phiên tranh chỗ. Không dùng URL cơ sở dữ liệu đang vận hành.
3. Để kiểm tra trình duyệt, cài PostgREST trong PATH hoặc đặt `POSTGREST_BIN` trỏ đến tệp thực thi. Cài Chromium bằng `npx playwright install chromium` hoặc đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` trỏ đến Chrome trên máy. Dừng máy chủ Next.js khác trong cùng thư mục trước khi dựng. Các cổng 3037, 55441 và 55442 cần để trống trên 127.0.0.1.
4. Chạy `npm run test:local`. Lệnh bao gồm kiểm tra cơ sở dữ liệu nói trên, dựng ứng dụng với cấu hình thử, tạo ba vai trò và một sinh viên mới với miền example.test. Tài khoản và thư chỉ tồn tại trong phiên thử. PostgREST truy cập PostgreSQL thật trên máy. Dịch vụ xác thực được mô phỏng. Kết nối WebSocket bị ngắt có chủ đích để thử đồng bộ dự phòng.
5. Kiểm tra `outputs/unimate-qa/screens`, `outputs/unimate-qa/public` và `outputs/unimate-qa/layouts.json`. HTTP 503 trong ca thử đọc thông báo là lỗi giả lập. Sau khi kết thúc, lệnh tự dừng các dịch vụ tạm. Thư mục `.next` dùng cấu hình thử. Dựng lại với cấu hình của môi trường đích trước khi dùng `npm start`.

## 2. Cấu hình Supabase

1. Tạo dự án thử tách biệt. Kiểm tra mã dự án và lịch sử migration trước mỗi thay đổi. Có 15 tệp SQL trong [thư mục migration](../supabase/migrations). Danh sách theo thứ tự nằm ở [README](../README.md). Với bản nâng cấp, tạo và thử phục hồi bản sao trước. Trên bản sao thử, chạy `npx supabase migration list`, kiểm tra `npx supabase db push --dry-run` rồi áp dụng phần chênh lệch đã duyệt.
2. Xác nhận publication `supabase_realtime` gồm `messages`, `notifications` và `conversation_members`. Kiểm tra cả quyền truy cập lẫn sự kiện thực bằng hai phiên. Phải ghi nhận kết nối WebSocket thành công để kết luận Realtime hoạt động.
3. Đặt Site URL và `NEXT_PUBLIC_APP_URL` cùng miền của từng môi trường. Chỉ cho phép URL callback của bản thử đã chọn, ví dụ `http://127.0.0.1:3037/auth/callback` hoặc `https://<ten-ban-thu>/auth/callback`. Tránh trộn localhost và 127.0.0.1. Thử liên kết về `/onboarding` và `/reset-password`, liên kết không hợp lệ và liên kết đã dùng.
4. Cấu hình SMTP dự kiến trên môi trường thử. Kiểm tra lỗi gửi, giới hạn tần suất và hộp thư do người thử kiểm soát. Giới hạn trong bộ nhớ chỉ có hiệu lực theo tiến trình. Kiểm tra riêng giới hạn Auth và RPC trên dịch vụ đích.
5. **Tạo tài khoản Admin đầu tiên:**
   Đăng ký một tài khoản bình thường qua `/register`, sau đó trong Supabase SQL Editor (quyền postgres) gán quyền admin:
   ```sql
   UPDATE public.user_roles
   SET role = 'admin'
   WHERE user_id = (
     SELECT user_id FROM public.profile_private WHERE email = 'admin@example.edu.vn'
   );
   ```
6. Chạy bộ kiểm tra SQL trên cơ sở dữ liệu thử tách biệt. Ba tệp trong `supabase/tests/` chạy trong giao dịch có hoàn tác. Đối chiếu kết quả với nhật ký trên máy và ghi phiên bản đã chạy. Các tệp tạo người dùng mẫu và trigger mô phỏng lỗi cần quyền quản trị trên cơ sở dữ liệu thử.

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
| `NEXT_PUBLIC_APP_URL` | Có | URL chính xác của môi trường đang dựng, tách Preview và Production |
| `ALLOWED_STUDENT_EMAIL_DOMAINS` | Tùy chọn | Ví dụ `hutech.edu.vn` nếu muốn giới hạn domain khi đăng ký |

4. **Lưu ý Vercel CLI trên máy Windows (nếu deploy bằng CLI):**
   - Bản cài global cũ `vercel@50.39.0` tại `C:\Users\ACER\AppData\Roaming\npm\node_modules\vercel` bị thiếu module `@vercel/python-analysis` nên lỗi khi chạy lệnh.
   - Nếu cần kiểm tra hoặc deploy từ CLI mà không thêm `vercel` vào `package.json`, dùng `npx --yes vercel@latest` (đã xác nhận chạy `Vercel CLI 68.4.0 (native)`), sau đó đăng nhập bằng `npx --yes vercel@latest login`.

5. **Lưu ý GitHub Actions CI cho Repo SHA-256:**
   - Repository `PHP2301/HUTECHMATE` sử dụng định dạng đối tượng Git **SHA-256**. Workflow `.github/workflows/ci.yml` đã nâng cấp lên `actions/checkout@v5` kèm `GIT_DEFAULT_HASH: sha256` để khắc phục lỗi `mismatched algorithms: client sha1; server sha256` (gặp ở Run `47095811078`).

6. **Đối chiếu danh mục.** Migration 0012 đã nhập 58 học phần. Kiểm tra đủ 155 tín chỉ, 150 tín chỉ khi bỏ GDTC và GDQP, cùng bốn môn GDQP có 0 tín chỉ. Chỉ nhập lại sau khi đã xem các thay đổi dự kiến.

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

## 5. Tích hợp và phát hành

CI trên nhánh chính kiểm tra mã, dựng ứng dụng, kiểm tra cơ sở dữ liệu và chạy Playwright công khai. Lần chạy thủ công trên main dùng thêm GitHub Environment `staging`. Thiết lập riêng `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, email và mật khẩu cho `TEST_STUDENT_A`, `TEST_STUDENT_B`, `TEST_ADMIN` với hậu tố `_EMAIL` và `_PASSWORD`, cùng `TEST_CONVERSATION_ID`. Hai sinh viên phải có chung hội thoại riêng dành cho thử nghiệm. Bài thử gửi tin vào đúng hội thoại chỉ định. Không dùng tài khoản hoặc cuộc trò chuyện của người dùng thật.

Trước khi phát hành, kiểm tra lại trên đúng mã bản dựng. Ghi kết quả M01–M12 trên hai trình duyệt di động, trong đó có điện thoại thật. Chốt sao lưu, phiên bản trước, người trực và phạm vi được chủ dự án duyệt. Lần diễn tập trên máy chỉ đo phục hồi dữ liệu mẫu. Thử riêng việc quay lại ứng dụng cũ với lược đồ đã nâng cấp. Dừng phát hành nếu có lỗi quyền, mất dữ liệu, gửi trùng hoặc sai sĩ số.

Sau khi mở, kiểm tra đăng nhập, nhóm, thông báo, chat và nhật ký. Nếu xảy ra sự cố, tạm dừng thao tác ghi liên quan và quay lại bản ứng dụng đã xác nhận tương thích. Khôi phục dữ liệu trên bản sao riêng để đối soát trước mọi quyết định thay thế dữ liệu chính. Ghi kết quả sau 24 giờ, 48 giờ và 7 ngày trong biên bản bàn giao.
