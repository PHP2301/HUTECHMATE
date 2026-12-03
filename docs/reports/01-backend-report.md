# UniMate — Backend, Architecture & Security Report (Member 01)

## 1. Phạm vi sở hữu & Tổng quan
Báo cáo bàn giao của **Member 01 (Tech Lead & Backend Engineer)** tổng hợp công tác thiết lập kiến trúc tổng thể, cơ sở dữ liệu PostgreSQL / Supabase, xác thực SSR, bảo mật RLS, module Auth & Hồ sơ sinh viên, và tích hợp mã nguồn toàn đội.

---

## 2. Kiến trúc & Cơ sở dữ liệu (`supabase/migrations/*`)

### 2.1. Danh sách 8 SQL Migrations có thứ tự
1. `202612030001_extensions_and_enums.sql`: Bật `pgcrypto`, `pg_trgm`; tạo hàm thuần `IMMUTABLE` `public.normalize_vi_search(text)` cho tìm kiếm tiếng Việt không dấu/có dấu trong cột sinh tự động; định nghĩa toàn bộ 17 domain enums.
2. `202612030002_core_academic_and_users.sql`: Thiết kế đa trường mở rộng (`universities`, `faculties`, `majors`, `academic_terms`), tách `profiles` và `profile_private` (giữ riêng tư email/MSSV/SĐT), `user_roles`, `skills`, `user_skills`, trigger `handle_new_user()` (luôn gán vai trò mặc định `student`), và các hàm `is_admin()`, `is_active_user()`.
3. `202612030003_courses_and_study_groups.sql`: Bảng `courses` (hỗ trợ `credits >= 0` cho GDQP, `UNIQUE (university_id, code)`, `allow_study_group`, `linked_project_type`, `is_demo`, cột `search_text` + GIN `gin_trgm_ops`, **không lưu cột điểm cá nhân**), `import_batches`, `study_groups` (tách độc lập `moderation_status` & `operational_status`), `study_group_members`.
4. `202612030004_project_groups_and_recruitment.sql`: `project_groups`, `project_group_members`, `project_required_skills`, `recruitment_posts`, `join_requests` (partial unique index chặn gửi trùng đơn `pending`).
5. `202612030005_chat_notifications_moderation.sql`: `contact_requests`, `conversations`, `conversation_members`, `messages` (`UNIQUE (conversation_id, sender_id, client_message_id)` + index cursor), `notifications`, `moderation_logs`, `reports` (kèm `evidence_snapshot`), `rate_limit_events`.
6. `202612030006_functions_transactions_and_recommendation.sql`: Các `SECURITY DEFINER` RPCs (`SET search_path = public`) khóa `FOR UPDATE`: `check_rate_limit`, `join_study_group`, `leave_study_group`, `create_project_group_with_leader`, `accept_join_request`, `reject_join_request`, `remove_project_member`, `transfer_project_leadership`, `accept_contact_request`, `send_message_idempotent`, `moderate_entity`, trigger `requeue_on_material_edit`, và hàm `get_recommended_project_groups` (trọng số Required=2, Preferred=1).
7. `202612030007_rls_and_grants.sql`: Bật RLS cho 100% bảng (`26` bảng), phân quyền tối thiểu `GRANT EXECUTE`, chặn sinh viên tự nâng quyền `user_roles`, chặn Admin đọc toàn bộ tin nhắn riêng tư chưa bị báo cáo, thu hồi quyền chat ngay khi rời/bị loại, cấu hình `supabase_realtime`.
8. `202612030008_seed_reference_data.sql`: Dữ liệu tham chiếu HUTECH / VJIT / CNTT và 34 kỹ năng chuẩn hóa (không tạo danh mục 58 môn học giả).

---

## 3. Xác thực, Bảo mật & Hồ sơ (`src/lib/*`, `src/features/auth/*`, `src/features/profile/*`)
- **Next.js 16 Session Proxy (`src/proxy.ts`, `src/lib/supabase/session-proxy.ts`):** Sử dụng chuẩn `proxy` của Next.js 16.5.0, xác minh người dùng bằng `supabase.auth.getUser()`, bảo vệ route riêng tư và `/admin/*` (redirect về `/login` hoặc `/dashboard?error=forbidden`).
- **Auth Module:** `loginAction`, `registerAction`, `forgotPasswordAction`, `resetPasswordAction`, `logoutAction`, `/auth/callback` (chống open redirect bằng `sanitizeRedirectPath`), trang `/login`, `/register`, `/forgot-password`, `/reset-password`.
- **Profile Module:** `/onboarding`, `/profile`, `/settings`, `/privacy`, `/terms`; `saveProfileAction` chủ động loại bỏ mọi trường `role` hoặc `account_status` gửi từ client để chống leo thang đặc quyền.
- **Tích hợp Dashboard:** `src/app/(app)/dashboard/page.tsx` kết nối trực tiếp tới `getRecommendedProjectGroups`, `listCourses`, `listMyProjectGroups`, `listMyStudyGroups`.

---

## 4. Kết quả Kiểm thử Bảo mật & Build
- **Static Security Audit:**
  - 0 Client Components (`'use client'`) import `createSupabaseAdminClient` hoặc `SUPABASE_SERVICE_ROLE_KEY`.
  - 0 lần sử dụng `dangerouslySetInnerHTML`, 0 emoji trong `src/`, 0 `: any` / `as any`.
- **`npm run lint`:** Pass (exit code 0, 0 errors).
- **`npm run typecheck`:** Pass (exit code 0).
- **`npm run test:unit`:** Pass — 8 files / 38 tests passed (bao gồm 6 tests trong `tests/unit/auth-security/security.test.ts`).
- **`npm run build`:** Pass — build sạch toàn bộ 30 routes và `Proxy`.
- **Blocker ghi nhận:** Chưa có kết nối Supabase thật / Docker Desktop tắt (`BLK-02`) nên `supabase db push` và chạy `supabase/tests/rls_and_business_logic.sql` trên PostgreSQL live chưa thể thực thi trong phiên làm việc này.
