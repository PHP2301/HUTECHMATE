# UniMate

Nền tảng mã nguồn mở kết nối sinh viên **tìm nhóm đồ án (Chuyên ngành & Tốt nghiệp)** và **tập hợp nhu cầu đăng ký mở lớp học vượt / học lại / học cải thiện**.

> **Tuyên bố phạm vi & pháp lý (Non-Affiliation Disclaimer):**
> UniMate là dự án mã nguồn mở độc lập hỗ trợ sinh viên. Đây **không phải** hệ thống chính thức của Trường Đại học Công nghệ TP.HCM (HUTECH) hay Viện Công nghệ Việt – Hàn (VJIT). Việc một nhóm học vượt đạt sĩ số đề xuất **không đồng nghĩa** với việc nhà trường chính thức phê duyệt mở lớp.
>
> *English notice:* UniMate is an independent open-source student community platform and is **not** an official system of HUTECH or VJIT. Reaching a proposed group headcount does not guarantee official course opening by the university.

---

## 1. Tính năng cốt lõi / Core Features

1. **Tập hợp nhu cầu học vượt / học lại / học cải thiện (`/courses`, `/study-groups`):**
   - Sinh viên chọn học phần từ danh mục `courses` trong cơ sở dữ liệu (hỗ trợ tìm kiếm tiếng Việt có dấu và không dấu).
   - Các học phần đồ án (`CMP436`, `CMP497`) điều hướng sang module đồ án tương ứng.
   - Cơ chế tham gia/rời nhóm giao dịch PostgreSQL (`FOR UPDATE`) chống vượt sĩ số tối đa và tách biệt `moderation_status` với `operational_status`.
2. **Tìm nhóm đồ án & Gợi ý theo kỹ năng (`/projects`, `/recruitment`):**
   - Hỗ trợ Đồ án chuyên ngành (`specialized`) và Đồ án tốt nghiệp (`graduation`).
   - Thuật toán gợi ý giải thích được (Explainable Skill Matching, không sử dụng LLM/API trả phí): `Required = 2`, `Preferred = 1`, `Match Score = ROUND((matched_weight / total_weight) * 100)`. Nhóm chưa gắn kỹ năng yêu cầu trả về `NULL` (hiển thị "Chưa đủ dữ liệu").
   - Quy trình duyệt đơn gia nhập nguyên tử (`accept_join_request`), chuyển quyền trưởng nhóm, rời nhóm và tự động thu hồi quyền chat.
3. **Chat & Thông báo Realtime (`/messages`, `/notifications`):**
   - Chat 1-1 chỉ mở sau khi yêu cầu liên hệ (`contact_requests`) được chấp nhận.
   - Chat nhóm chỉ cho phép thành viên đang hoạt động (`left_at IS NULL`).
   - Hỗ trợ `client_message_id` idempotent, phân trang keyset cursor `(created_at, id)`, optimistic UI có retry, và đồng bộ tin nhắn bỏ lỡ khi reconnect.
4. **Admin Dashboard & Kiểm duyệt (`/admin`):**
   - Tách riêng layout `/admin/*`, bắt buộc nhập lý do khi từ chối hoặc ẩn nội dung, ghi nhận đầy đủ vào `moderation_logs`.
   - Admin không có quyền đọc đại trà tin nhắn riêng tư của sinh viên; chỉ xem `evidence_snapshot` giới hạn khi có báo cáo vi phạm (`reports`).
5. **Chợ sinh viên (`/market`, `/admin/market`)**
   - Giỏ hàng, đơn mua và đơn bán hỗ trợ tiền mặt, ví mô phỏng và chuyển khoản qua SePay.
   - SePay mặc định tắt. Xem [Hướng dẫn cài đặt, thử giao dịch và đối soát](docs/sepay.md) để cấu hình một tài khoản nhận tiền chung và ghi nhận khoản đã trả người bán.

---

## 2. Kiến trúc tổng quan / Architecture Overview

- **Frontend & Server Actions:** Next.js 16 App Router (`src/proxy.ts`), React 19, TypeScript (`strict: true`, zero `any`), Tailwind CSS v4, Zod v4.
- **Database, Auth & Realtime:** Supabase PostgreSQL, Row Level Security (RLS bật trên 100% bảng), PostgreSQL Transactional RPCs (`SECURITY DEFINER`), Supabase Realtime (`messages`, `notifications`).
- **Testing & CI:** Vitest (`jsdom`), Playwright (Chromium, 6 viewports), SQL RLS verification suite (`supabase/tests/`), GitHub Actions (`.github/workflows/ci.yml`).

Cấu trúc thư mục chính:

```text
src/
  app/                 # Routes (auth, app, admin, auth/callback, privacy, terms)
  components/          # UI primitives, shared components, layouts
  features/            # Domain modules (auth, profile, courses, study-groups, project-groups,
                       # recommendations, chat, notifications, moderation, admin)
  lib/                 # Supabase clients, auth guards, security/sanitization, rate-limit, utils
  types/               # Shared ActionResult, Database & Domain TypeScript contracts
supabase/
  migrations/          # 8 ordered SQL migrations (schema, RPCs, RLS, reference seeds)
  tests/               # SQL RLS & business logic verification suite
scripts/
  import-courses/      # CLI importer (CSV UTF-8 & XLSX)
tests/
  unit/                # Vitest unit tests
  integration/         # Vitest integration tests
  e2e/                 # Playwright end-to-end & responsive tests
```

---

## 3. Cài đặt môi trường Local / Local Setup

### Yêu cầu / Prerequisites

- Node.js >= 20 (khuyến nghị Node 22 LTS)
- npm >= 10
- Tài khoản Supabase (Free tier) hoặc Supabase CLI + Docker Desktop cho local DB

### Bước 1: Cài đặt dependencies

```bash
npm ci
```

### Bước 2: Cấu hình biến môi trường

Sao chép `.env.example` thành `.env.local` và điền thông tin kết nối Supabase:

```bash
cp .env.example .env.local
```

| Biến môi trường | Bắt buộc | Phạm vi | Mô tả |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có (cho Auth/DB) | Public | URL dự án Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có (cho Auth/DB) | Public | Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Khuyến nghị | Server-only | Dùng cho tác vụ server admin/notification; tuyệt đối không lộ ra client |
| `NEXT_PUBLIC_APP_URL` | Có | Public | URL gốc ứng dụng (`http://localhost:3000` ở local) |
| `ALLOWED_STUDENT_EMAIL_DOMAINS` | Tùy chọn | Server-only | Danh sách domain email sinh viên được phép đăng ký (phân tách dấu phẩy, để trống để cho phép mọi email hợp lệ) |
| `E2E_SUPABASE_ENABLED` | Tùy chọn | Test | Đặt `true` nếu chạy E2E với dự án Supabase test riêng |
| `E2E_STUDENT_A_EMAIL`, `E2E_STUDENT_A_PASSWORD`, ... | Tùy chọn | Test | Tài khoản test phục vụ E2E live |

Lưu ý: Khi chưa cấu hình Supabase env, các route công khai (`/`, `/privacy`, `/terms`, `/login`) vẫn khởi động an toàn mà không crash.

### Bước 3: Chạy phát triển / Run Development Server

```bash
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

---

## 4. Supabase Migrations & Kiểm thử RLS / Database Setup

Các file migration được đặt theo thứ tự trong `supabase/migrations/`:

1. `202612030001_extensions_and_enums.sql`
2. `202612030002_core_academic_and_users.sql`
3. `202612030003_courses_and_study_groups.sql`
4. `202612030004_project_groups_and_recruitment.sql`
5. `202612030005_chat_notifications_moderation.sql`
6. `202612030006_functions_transactions_and_recommendation.sql`
7. `202612030007_rls_and_grants.sql`
8. `202612030008_seed_reference_data.sql`

Đẩy migration lên Supabase (local hoặc linked project):

```bash
npx supabase db push
```

Chạy bộ kiểm thử RLS & nghiệp vụ PostgreSQL (chạy an toàn trong `BEGIN ... ROLLBACK`):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_business_logic.sql
```

---

## 5. Import Danh mục Học phần / Course Import Instructions

Hệ thống hỗ trợ import danh mục học phần từ file CSV (UTF-8 / UTF-8 BOM) hoặc `.xlsx` qua:

- **Admin UI:** `/admin/courses` (Wizard 8 bước có preview lỗi, phát hiện trùng mã, từ chối file chứa cột điểm cá nhân, hỗ trợ môn 0 tín chỉ như GDQP).
- **CLI Script:**

```bash
# Import file dữ liệu mẫu [DEMO] dùng cho kiểm thử:
npm run import:courses -- --file data/demo_courses_sample.csv --demo

# Import file danh mục chính thức do chủ dự án cung cấp:
npm run import:courses -- --file data/unimate_hutech_cntt_courses.csv
```

> **Lưu ý dữ liệu:** File mẫu `data/demo_courses_sample.csv` chỉ dùng cho kiểm thử kỹ thuật (`is_demo = true`). Không tự ý bịa đặt dữ liệu học phần chính thức; danh mục 58 học phần CNTT HUTECH cần được cung cấp tại `data/unimate_hutech_cntt_courses.csv`.

---

## 6. Lệnh kiểm thử & Chất lượng mã / Testing & Quality Commands

```bash
# Kiểm tra ESLint (cấm `any`)
npm run lint

# Kiểm tra TypeScript strict mode
npm run typecheck

# Chạy Vitest (Unit + Integration tests)
npm run test:unit

# Chạy toàn bộ kiểm tra tĩnh + unit test
npm run check

# Build production Next.js
npm run build

# Chạy Playwright E2E tests (yêu cầu đã build hoặc server đang chạy)
npm run test:e2e
```

---

## 7. Tài liệu liên quan / Related Documentation

- Đặc tả hệ thống: `docs/team/spec.md`
- Hợp đồng API & Actions: `docs/team/api-contract.md`
- Hướng dẫn triển khai Vercel Hobby + Supabase Free: `docs/deployment.md`
- Giấy phép & lưu ý dữ liệu: `LICENSE`
