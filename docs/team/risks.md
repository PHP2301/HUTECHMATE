# UniMate — Sổ theo dõi Rủi ro & Blocker (Risks & Blockers)

| Mã | Mức độ | Mô tả vấn đề | Ảnh hưởng | Phương án xử lý / Trạng thái |
|---|---|---|---|---|
| **BLK-01** | Cao | Tập tin `data/unimate_hutech_cntt_courses.csv` (58 học phần HUTECH CNTT) chưa có trong thư mục `d:\PTPMMNM\data\` | Chưa thể thực hiện nghiệm thu import dữ liệu thật 58 môn | Xây dựng sẵn bộ import CSV/XLSX 8 bước + CLI script sẵn sàng nhận `data/unimate_hutech_cntt_courses.csv`, kèm file mẫu `[DEMO]` (`data/demo_courses_sample.csv`) cho unit/integration test. Không tự tạo dữ liệu môn học giả. |
| **BLK-02** | Cao | Chưa có Supabase URL / Anon Key / Service Role Key và Docker Desktop daemon đang tắt | Chưa thể chạy `supabase db push` hoặc test Realtime/RLS trực tiếp trên PostgreSQL live | Hoàn thiện đầy đủ 8 migrations + RLS + SQL test suite (`supabase/tests/rls_and_business_logic.sql`), đảm bảo ứng dụng không crash khi thiếu env trên public routes, tách riêng trạng thái nghiệm thu Local vs Live. |
| **BLK-03** | Trung bình | Chưa cấu hình GitHub remote và `gh` CLI chưa cài đặt | Chưa push code lên GitHub và chưa kích hoạt GitHub Actions từ xa | Tạo sẵn `.github/workflows/ci.yml` chuẩn và lịch sử Git branch nội bộ sạch. |
| **BLK-04** | Trung bình | Vercel CLI toàn cục báo lỗi thiếu `@vercel/python-analysis` trên Node 26 và chưa có Vercel project/credentials | Chưa thể deploy Preview/Production trực tiếp | Tạo tài liệu `docs/deployment.md` đầy đủ và giữ cấu hình tương thích Vercel Hobby mặc định. |
| **RSK-01** | Thấp | Next.js 16 thay đổi quy ước `middleware.ts` sang `proxy.ts` và Zod v4 có khác biệt API nhỏ | Có thể phát sinh cảnh báo build hoặc type error nếu dùng API cũ | Tech Lead kiểm tra trực tiếp signature từ `node_modules/next` và kiểm thử typecheck ngay sau khi cài đặt. |
