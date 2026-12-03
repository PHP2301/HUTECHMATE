# UniMate — Nhật ký Quyết định Kiến trúc (ADRs)

## ADR-001: Next.js 16 App Router (`src/proxy.ts`) + React 19 + Tailwind CSS v4
- **Quyết định:** Sử dụng `next@^16.5.0`, `react@^19.3.1`, `tailwindcss@^4.3.5` (`@tailwindcss/postcss`), `zod@^4.6.7`, `@supabase/ssr@^0.12.7`.
- **Lý do:** Đây là các phiên bản ổn định mới nhất tương thích hoàn toàn với `@hookform/resolvers@^7.0.10` (`zod: ^3.25.0 || ^4.0.0`). Lưu ý Next.js 16 hỗ trợ `src/proxy.ts` (hoặc `middleware.ts`); Tech Lead kiểm tra trực tiếp trong `node_modules/next` sau cài đặt để dùng đúng quy ước chuẩn.

## ADR-002: Hàm SQL `IMMUTABLE` chuẩn hóa tiếng Việt thay cho `unaccent()`
- **Quyết định:** Tạo hàm SQL thuần `public.normalize_vi_search(text)` (`IMMUTABLE STRICT`) dùng `translate()` cho toàn bộ bảng chữ cái tiếng Việt có dấu kết hợp `lower()` và `regexp_replace()`.
- **Lý do:** Extension `unaccent` mặc định của PostgreSQL được đánh dấu `STABLE`, không thể dùng trực tiếp trong cột `GENERATED ALWAYS AS (...) STORED` của bảng `courses` hay `project_groups`. Hàm `IMMUTABLE` cho phép tạo cột sinh tự động + chỉ mục `GIN (gin_trgm_ops)` để tìm kiếm có dấu và không dấu nhanh ngay trong PostgreSQL.

## ADR-003: Tách biệt độc lập `moderation_status` và `operational_status`
- **Quyết định:** Cả `study_groups` và `project_groups` lưu 2 cột riêng: `moderation_status` (`pending | approved | rejected | hidden`) và `operational_status` (`recruiting | target_reached | closed | cancelled` / `recruiting | full | closed | cancelled`).
- **Lý do:** Trạng thái kiểm duyệt của Admin không bị ghi đè khi số lượng thành viên thay đổi (đạt sĩ số hoặc rời nhóm), và khi trưởng nhóm chỉnh sửa nội dung quan trọng, trigger/RPC có thể đưa `moderation_status` về `pending` mà không làm mất trạng thái thành viên hiện hữu.

## ADR-004: Đọc CSV bằng `papaparse` + XLSX bằng `exceljs`
- **Quyết định:** Sử dụng `papaparse` cho CSV (hỗ trợ tốt UTF-8 BOM tiếng Việt) và `exceljs` cho XLSX thay vì gói `xlsx` (`0.18.5` trên npm có lỗ hổng prototype pollution/ReDoS đã biết).
- **Lý do:** Đảm bảo an toàn bảo mật khi nhận file upload từ Admin và hỗ trợ đầy đủ cả CSV lẫn `.xlsx`.

## ADR-005: Phân chia sở hữu file tuyệt đối không chồng lấn cho 4 Agent song song
- **Quyết định:** Toàn bộ 4 thành viên làm việc trên các cây thư mục tách biệt; chỉ Member 01 sửa `package.json`, `src/types/*`, `supabase/migrations/*`, và thực hiện tích hợp Git branch sau các đợt làm việc song song.
- **Lý do:** Loại bỏ xung đột khi 4 agent thực thi song song trên cùng workspace.

## ADR-006: Không lưu điểm số cá nhân & Không suy đoán quy định học vụ
- **Quyết định:** Bảng `courses` không có cột điểm số/GPA; bộ parser import chủ động cảnh báo/loại bỏ cột điểm nếu file nguồn là bảng điểm cá nhân; các học phần `project` (`CMP436`, `CMP497`), `internship`, `national_defense` mặc định `allow_study_group = false` và cho phép Admin bật/tắt theo chính sách trường.
- **Lý do:** Tuân thủ tuyệt đối yêu cầu bảo vệ dữ liệu cá nhân sinh viên và tránh suy đoán điều kiện mở lớp chính thức của HUTECH.
