# UniMate — Đặc tả Hệ thống & Kiến trúc (System Specification)

> **Tuyên bố phạm vi & pháp lý (Non-Affiliation Disclaimer):**
> UniMate là nền tảng mã nguồn mở độc lập hỗ trợ sinh viên kết nối tìm nhóm đồ án và tập hợp nhu cầu đăng ký mở lớp học vượt. Đây **không phải** hệ thống chính thức của Trường Đại học Công nghệ TP.HCM (HUTECH) hay Viện Công nghệ Việt – Hàn (VJIT). Việc một nhóm học vượt đạt sĩ số đề xuất **không đồng nghĩa** với việc nhà trường chính thức phê duyệt mở lớp.

---

## 1. Mục tiêu & Phạm vi MVP

1. **Tập hợp nhu cầu học vượt / học lại / học cải thiện:**
   - Sinh viên chọn học phần từ danh mục `courses` trong database (không tự nhập mã môn tùy ý).
   - Hỗ trợ 3 lý do đăng ký: `accelerate` (học vượt), `retake` (học lại), `improve` (học cải thiện).
   - Trạng thái kiểm duyệt (`pending | approved | rejected | hidden`) độc lập với trạng thái hoạt động (`recruiting | target_reached | closed | cancelled`).
   - Đạt sĩ số đề xuất hiển thị **"Đã đạt sĩ số đề xuất"** — tuyệt đối không ghi "Nhà trường đã mở lớp".
   - Rời nhóm hoặc tham gia nhóm sử dụng transaction PostgreSQL (`FOR UPDATE`) để đảm bảo tính nhất quán và không vượt giới hạn tối đa.

2. **Tìm nhóm đồ án (Chuyên ngành & Tốt nghiệp) & Tuyển thành viên:**
   - Hỗ trợ `specialized` (Đồ án chuyên ngành, liên kết học phần `CMP436` — 3 tín chỉ) và `graduation` (Đồ án tốt nghiệp, liên kết học phần `CMP497` — 12 tín chỉ).
   - Khi sinh viên chọn `CMP436` hoặc `CMP497`, hệ thống điều hướng sang module đồ án tương ứng thay vì mở nhóm học vượt.
   - Trưởng nhóm tạo nhóm, duyệt/từ chối yêu cầu tham gia (`pending | accepted | rejected | withdrawn`), đóng tuyển, loại thành viên hoặc chuyển quyền trưởng nhóm.
   - Bài đăng tìm nhóm (`seeking_group`) hoặc tuyển thành viên (`recruiting_members`) đều qua kiểm duyệt Admin.

3. **Gợi ý nhóm phù hợp (Explainable Skill Matching — Không dùng LLM/API trả phí):**
   - Chuẩn hóa theo `skill_id` (chỉ tính các kỹ năng đang hoạt động `is_active = true`, loại bỏ trùng lặp).
   - Trọng số: Kỹ năng bắt buộc (`required`) = **2**, Kỹ năng ưu tiên (`preferred`) = **1**.
   - Công thức: `Match Score = ROUND((matched_weight / total_weight) * 100)`.
   - Nếu nhóm chưa khai báo kỹ năng yêu cầu (`total_weight = 0`): trả về `null`, UI hiển thị **"Chưa đủ dữ liệu"** (không hiển thị 100%).
   - Loại bỏ nhóm chưa duyệt, đã đóng/hủy/đầy hoặc sinh viên đã tham gia.
   - Sắp xếp: `match_score DESC NULLS LAST, updated_at DESC, id ASC`.

4. **Chat & Thông báo Realtime (Supabase Realtime + PostgreSQL):**
   - Chat riêng giữa 2 sinh viên chỉ mở sau khi yêu cầu liên hệ (`contact_requests`) được chấp nhận.
   - Chat nhóm chỉ dành cho thành viên đang hoạt động (`left_at IS NULL AND removed_at IS NULL`).
   - Idempotency theo `client_message_id`, phân trang theo cursor `(created_at, id)`, optimistic UI có trạng thái gửi lỗi & thử lại.
   - Khi mất kết nối, ứng dụng đồng bộ lại lịch sử theo thời gian và mã tin đã tải đủ. Trung tâm thông báo hiển thị 6 mục mỗi trang và đếm toàn bộ mục chưa đọc.
   - Khi thành viên rời nhóm hoặc bị loại, RLS thu hồi ngay quyền đọc/gửi tin nhắn.

5. **Admin Dashboard & Kiểm duyệt:**
   - Hai vai trò tài khoản: `student` và `admin` (lưu tại `user_roles`, không cho phép sinh viên tự sửa).
   - Từ chối/ẩn nội dung bắt buộc nhập lý do; mọi thao tác ghi vào `moderation_logs`.
   - Khi trưởng nhóm sửa nội dung quan trọng của nhóm/bài đăng đã duyệt, trạng thái kiểm duyệt quay về `pending` để duyệt lại.
   - Admin không mặc nhiên đọc toàn bộ tin nhắn riêng của sinh viên; chỉ xử lý nội dung bị báo cáo (`reports`).

6. **Ngoài phạm vi MVP (Bị loại trừ):**
   - Không thanh toán, quảng cáo, mạng xã hội giải trí, gọi video/thoại, gửi file lớn, hoặc SSO nội bộ nhà trường.

---

Hồ sơ, trường riêng, kỹ năng và cờ hoàn thiện được lưu chung qua `save_student_profile`. Đơn mới và lời mời phải tạo thông báo cùng giao dịch. Danh sách gợi ý loại nhóm hết hạn theo giờ Việt Nam và nhóm đã có đơn chờ của sinh viên. Việc cập nhật tình trạng tài khoản, kỹ năng, quyền mở nhóm và xử lý báo cáo phải có nhật ký.

## 2. Dữ liệu Học phần Thực tế & Quy tắc Import (`courses`)

- Tập tin mục tiêu do chủ dự án cung cấp: `data/unimate_hutech_cntt_courses.csv` (58 học phần CNTT – Viện Công nghệ Việt – Hàn, HUTECH; tổng 155 tín chỉ, 150 tín chỉ không tính GDTC & GDQP; 4 học phần GDQP = 0 tín chỉ; `CMP436` = 3 tín chỉ; `CMP497` = 12 tín chỉ).
- **Danh mục hiện có.** Migration 0012 nạp 58 học phần từ danh mục đã cung cấp. Lệnh `npm run test:db` so từng mã, tên và tín chỉ với CSV. Tệp `demo_courses_sample.csv` dành cho kiểm thử riêng.
- **Phân trang.** Trên máy tính và điện thoại, sinh viên xem tối đa 5 học phần hoặc 6 nhóm học vượt mỗi trang. Quản trị viên xem tối đa 6 học phần mỗi trang. Tìm kiếm và bộ lọc áp dụng cho toàn bộ danh mục trước khi phân trang.
- **Ràng buộc schema `courses`:**
  - Cho phép `credits >= 0` (để hỗ trợ học phần GDQP 0 tín chỉ).
  - Ràng buộc duy nhất `UNIQUE (university_id, code)` và `UPSERT` idempotent khi import lại.
  - **Không lưu bất kỳ cột điểm số / GPA cá nhân nào** trong bảng `courses` hoặc dữ liệu public; parser từ chối/loại bỏ cột điểm cá nhân nếu phát hiện.
  - Cấu hình `allow_study_group`: mặc định `false` cho học phần đồ án (`project`), thực tập (`internship`), giáo dục quốc phòng (`national_defense`), và đặt `linked_project_type` cho `CMP436` (`specialized`) và `CMP497` (`graduation`). Admin có thể cấu hình danh sách môn được phép mở nhóm học vượt.

---

## 3. Sơ đồ Cơ sở dữ liệu (ERD)

```mermaid
erDiagram
    universities ||--o{ faculties : has
    faculties ||--o{ majors : has
    universities ||--o{ academic_terms : defines
    universities ||--o{ courses : offers

    profiles ||--|| profile_private : protects
    profiles ||--|| user_roles : has_role
    profiles ||--o{ user_skills : possesses
    skills ||--o{ user_skills : tagged_in

    courses ||--o{ study_groups : requested_for
    academic_terms ||--o{ study_groups : scheduled_in
    study_groups ||--o{ study_group_members : has_members

    majors ||--o{ project_groups : scoped_to
    academic_terms ||--o{ project_groups : scheduled_in
    project_groups ||--o{ project_group_members : has_members
    project_groups ||--o{ project_required_skills : requires
    skills ||--o{ project_required_skills : required_by
    project_groups ||--o{ join_requests : receives
    project_groups ||--o{ recruitment_posts : advertised_by

    profiles ||--o{ contact_requests : initiates_or_receives
    conversations ||--o{ conversation_members : includes
    conversations ||--o{ messages : contains

    profiles ||--o{ notifications : receives
    profiles ||--o{ reports : submits
    profiles ||--o{ moderation_logs : audited_by
    profiles ||--o{ import_batches : imports
```

---

## 4. Kiến trúc Đa trường (Multi-University Extensibility)

- Mọi thực thể học thuật (`faculties`, `majors`, `academic_terms`, `courses`, `profiles`, `study_groups`, `project_groups`) đều tham chiếu `university_id` (hoặc gián tiếp qua `major_id` / `course_id`).
- Dữ liệu seed chỉ tạo sẵn cấu trúc tham chiếu cho HUTECH / VJIT / CNTT để phục vụ MVP nhưng schema hoàn toàn cho phép Admin thêm trường, khoa/viện, ngành học và chương trình đào tạo mới mà không cần sửa cấu trúc bảng.
