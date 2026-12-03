# UniMate — Tài liệu Bàn giao Thuật toán Gợi ý Nhóm & Nghiệp vụ Học phần (Member 03)

## 1. Nguyên tắc Thiết kế Thuật toán Gợi ý (Explainable Skill Matching)

- **Không sử dụng LLM / AI API:** Hệ thống gợi ý nhóm đồ án (`src/features/recommendations/engine.ts` và hàm SQL `public.get_recommended_project_groups`) hoàn toàn xác định (deterministic), minh bạch và giải thích được dựa trên đối chiếu kỹ năng (`skills`).
- **Chuẩn hóa dữ liệu đầu vào:**
  - Chỉ tính các kỹ năng đang hoạt động (`skills.is_active = true`).
  - Loại bỏ trùng lặp theo `skill_id` ở cả phía sinh viên (`user_skills`) và phía nhóm đồ án (`project_required_skills`).
  - Nếu một `skill_id` vừa được đánh dấu `required` vừa bị trùng với `preferred`, hệ thống ưu tiên giữ mức `required` (trọng số 2).

## 2. Công thức Tính điểm & Trọng số

| Mức độ yêu cầu (`requirement_level`) | Trọng số (`weight`) |
|---|---|
| `required` (Kỹ năng bắt buộc) | **2** |
| `preferred` (Kỹ năng ưu tiên) | **1** |

- `total_weight`: Tổng trọng số của tất cả kỹ năng active đã loại trùng mà nhóm yêu cầu.
- `matched_weight`: Tổng trọng số của các kỹ năng trong `total_weight` mà sinh viên sở hữu (`user_skills`).
- **Công thức điểm phù hợp:**
  - Nếu `total_weight = 0` (nhóm chưa khai báo kỹ năng hoặc tất cả kỹ năng của nhóm đều bị tắt):
    - `match_score = null`
    - UI hiển thị: **"Chưa đủ dữ liệu"** (tuyệt đối không hiển thị `100%`).
  - Nếu `total_weight > 0`:
    - `match_score = ROUND((matched_weight / total_weight) * 100)` (số nguyên từ `0` đến `100`).

## 3. Lọc & Thứ tự Sắp xếp (Parity 1:1 giữa PostgreSQL và TypeScript)

- **Điều kiện lọc nhóm được gợi ý (trong SQL RPC):**
  - `moderation_status = 'approved'`
  - `operational_status = 'recruiting'`
  - `current_member_count < max_members`
  - Sinh viên hiện tại chưa phải là thành viên đang hoạt động (`left_at IS NULL AND removed_at IS NULL`) của nhóm đó.
- **Thứ tự sắp xếp chuẩn:**
  1. `match_score DESC NULLS LAST`
  2. `updated_at DESC`
  3. `id ASC`

## 4. Quy tắc Hiển thị UI cho Member 02 & Member 04

- **Nhãn hiển thị điểm:** Sử dụng helper `formatMatchScoreLabel(matchScore)` trong `src/features/recommendations/engine.ts`:
  - `null` -> `"Chưa đủ dữ liệu"`
  - `number` -> `"${matchScore}% phù hợp kỹ năng"`
- **Giải thích minh bạch:** Luôn hiển thị danh sách `matchedSkills` (kỹ năng trùng khớp) và `missingSkills` (kỹ năng còn thiếu — sắp xếp kỹ năng `required` trước `preferred`).
- **Cấm tuyệt đối:** Không dùng biểu tượng AI/sparkle, không ghi nhãn là "xác suất thành công" hay "tỷ lệ đậu đồ án".

## 5. Ràng buộc Nghiệp vụ Học phần & Nhóm Học vượt (Bàn giao bổ sung)

- **Import học phần (`src/features/courses/parser.ts`, `actions.ts`, `scripts/import-courses/import.ts`):**
  - Hỗ trợ học phần `0` tín chỉ (`credits >= 0` đến `30`).
  - Từ chối và không bao giờ lưu các cột điểm cá nhân / GPA (`diem`, `diem_tk`, `gpa`, `grade`, `score`, `xep_loai`, `mssv`).
  - `UPSERT` idempotent theo `(university_id, code)` và tự động đặt `allow_study_group = false` cho nhóm `project`, `internship`, `national_defense`; tự động gắn `linked_project_type = 'specialized'` cho `CMP436` và `'graduation'` cho `CMP497`.
  - Do chưa có file `data/unimate_hutech_cntt_courses.csv` (`BLK-01`), các bài kiểm thử dùng `data/demo_courses_sample.csv` gắn cờ `is_demo = true`.
- **Nhóm học vượt (`src/features/study-groups/`):**
  - Khi sinh viên chọn `CMP436` hoặc `CMP497`, `createStudyGroupAction` trả về `CONFLICT` kèm đường dẫn chuyển hướng `/projects/new?type=specialized|graduation`.
  - Khi nhóm học vượt đạt `target_size`, trạng thái `target_reached` hiển thị **"Đã đạt sĩ số đề xuất"** — tuyệt đối không hiển thị "Nhà trường đã mở lớp".
