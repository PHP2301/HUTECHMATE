# UniMate — Nhật ký Quyết định Kiến trúc (ADRs)

## ADR-001: Next.js 16 App Router (`src/proxy.ts`) + React 19 + Tailwind CSS v4
- **Quyết định:** Sử dụng `next@^16.5.0`, `react@^19.3.1`, `tailwindcss@^4.3.5` (`@tailwindcss/postcss`), `zod@^4.6.7`, `@supabase/ssr@^0.12.7`.
- **Lý do:** Tương thích `@hookform/resolvers@^7.0.10` (`zod: ^4.0.0`) và chuẩn `src/proxy.ts` của Next.js 16.5.

## ADR-002: Hàm SQL `IMMUTABLE` chuẩn hóa tiếng Việt thay cho `unaccent()`
- **Quyết định:** Dùng hàm `IMMUTABLE STRICT` `public.normalize_vi_search(text)` cho cột sinh `search_text` + chỉ mục GIN `gin_trgm_ops`.

## ADR-003: Tách biệt độc lập `moderation_status` và `operational_status`
- **Quyết định:** Lưu 2 cột riêng trên `study_groups` và `project_groups`.

## ADR-004: Đọc CSV bằng `papaparse` + XLSX bằng `exceljs`
- **Quyết định:** Tránh lỗ hổng CVE của gói `xlsx@0.18.5`.

## ADR-005: Phân chia sở hữu file tuyệt đối không chồng lấn cho 4 Agent song song
- **Quyết định:** Mỗi thành viên sở hữu thư mục riêng; Tech Lead quản lý cấu hình chung và tích hợp nhánh Git.

## ADR-006: Không lưu điểm số cá nhân & Không suy đoán quy định học vụ
- **Quyết định:** `courses` không có cột điểm; parser từ chối cột điểm cá nhân; đồ án/thực tập/GDQP mặc định `allow_study_group = false`.

## ADR-007: GitHub Actions `actions/checkout@v5` + `GIT_DEFAULT_HASH=sha256` cho repo SHA-256
- **Quyết định:** Nâng cấp `.github/workflows/ci.yml` lên `actions/checkout@v5` và đặt `GIT_DEFAULT_HASH: sha256`.
- **Lý do:** Repo `PHP2301/HUTECHMATE` dùng định dạng SHA-256 khiến `actions/checkout@v4` thất bại tại run `47095811078` với lỗi `mismatched algorithms: client sha1; server sha256`.

## ADR-008: Migration bổ sung `202612030009_wave3_security_hardening.sql`
- **Quyết định:** Không sửa 8 migration cũ; thêm migration `0009` để chặn tự duyệt (`moderation_status`) qua Data API trực tiếp, mở rộng trigger duyệt lại cho `description`/`summary`/`content`/`course_id`/`project_type`, tách quyền `contact_requests_update` (chỉ cancel/reject trực tiếp, accept bắt buộc qua RPC), và khóa `get_recommended_project_groups` chống truy vấn chéo người dùng.
