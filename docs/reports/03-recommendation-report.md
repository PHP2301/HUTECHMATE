# UniMate — Báo cáo Triển khai & Kiểm thử Member 03 (Full-stack & Recommendation Engineer)

## 1. Tổng quan Phân hệ Đã Triển khai

Member 03 phụ trách hoàn thiện toàn bộ phân hệ Học phần, Import danh mục, Nhóm học vượt, Nhóm đồ án, Bảng tin tìm đồng đội, Trang Nhóm của tôi, và Thuật toán gợi ý nhóm đồ án minh bạch.

### Danh sách module & route thuộc quyền sở hữu

1. **Học phần & Import (`src/features/courses/`, `scripts/import-courses/`, `src/app/(app)/courses/`)**:
   - `src/features/courses/schemas.ts`: Zod validation cho bộ lọc học phần, ánh xạ cột import, kiểm tra `credits >= 0` (hỗ trợ học phần 0 tín chỉ), phát hiện & chặn/loại bỏ các cột điểm cá nhân (`diem`, `diem_tk`, `gpa`, `grade`, `score`, `xep_loai`, `mssv`).
   - `src/features/courses/parser.ts`: Parser CSV (UTF-8 BOM qua `papaparse`) và Excel `.xlsx` (qua `exceljs`), phát hiện trùng mã, tính tổng tín chỉ (tổng, không tính GDTC & GDQP, số môn GDQP), gắn cờ `allow_study_group` và `linked_project_type` (`CMP436 -> specialized`, `CMP497 -> graduation`), chuẩn bị payload `UPSERT` idempotent theo `(university_id, code)`.
   - `src/features/courses/queries.ts` & `actions.ts`: Truy vấn tìm kiếm tiếng Việt có/không dấu qua `normalizeVietnameseText` + `search_text`, `previewCourseImportAction`, `commitCourseImportAction`, `toggleCourseStudyGroupAction`.
   - `src/features/courses/components/courses-browser.tsx` & `course-import-wizard.tsx`: Giao diện tra cứu học phần/nhóm học vượt và trình hướng dẫn Import 8 bước cho Admin.
   - `src/app/(app)/courses/page.tsx` & `src/app/(app)/courses/[id]/page.tsx`: Trang danh mục và chi tiết học phần.
   - `scripts/import-courses/import.ts`: CLI import (`npm run import:courses -- --file ... [--dry-run] [--demo]`).

2. **Nhóm học vượt (`src/features/study-groups/`, `src/app/(app)/study-groups/`)**:
   - `src/features/study-groups/schemas.ts`, `queries.ts`, `actions.ts`: Kiểm tra điều kiện học phần từ DB (`allow_study_group = true`), điều hướng `CMP436` / `CMP497` sang `/projects/new?type=specialized|graduation`, tạo nhóm (`moderation_status = 'pending'`), tham gia/rời nhóm qua RPC giao dịch (`join_study_group`, `leave_study_group`), đóng nhóm (`closeStudyGroupAction`).
   - `src/features/study-groups/components/create-study-group-form.tsx` & `study-group-detail-actions.tsx`.
   - `src/app/(app)/study-groups/page.tsx`, `src/app/(app)/study-groups/new/page.tsx`, `src/app/(app)/study-groups/[id]/page.tsx`: Trang chi tiết hiển thị thông tin học phần, thanh tiến độ sĩ số, nhãn **"Đã đạt sĩ số đề xuất"** khi đạt `target_size` (tuyệt đối không hiển thị "Nhà trường đã mở lớp"), nút tham gia/rời/đóng nhóm, liên kết tới `/messages?c=...` khi đã duyệt & tham gia, và nút báo cáo vi phạm.

3. **Nhóm đồ án (`src/features/project-groups/`, `src/app/(app)/projects/`)**:
   - `src/features/project-groups/schemas.ts`, `queries.ts`, `actions.ts`: Hỗ trợ lọc theo ngành (`majorId`), kỹ năng (`skillId`), vai trò cần tuyển (`role`), nhóm còn chỗ trống (`onlyMissingSlots`), loại đồ án (`specialized` / `graduation`); các Server Action `createProjectGroupAction`, `submitJoinRequestAction`, `acceptJoinRequestAction`, `rejectJoinRequestAction`, `withdrawJoinRequestAction`, `removeProjectMemberAction`, `leaveProjectGroupAction`, `transferLeadershipAction`, `closeProjectGroupAction`.
   - `src/features/project-groups/components/projects-browser.tsx`, `create-project-group-form.tsx`, `project-group-detail-client.tsx`.
   - `src/app/(app)/projects/page.tsx`: Hai tab **"Đồ án chuyên ngành"** và **"Đồ án tốt nghiệp"**, bộ lọc đầy đủ, mục **"Nhóm phù hợp với bạn"** khi đã đăng nhập (không dùng biểu tượng AI/sparkle), sử dụng `ProjectGroupCard` (tối đa 2 dòng tóm tắt, tối đa 4 kỹ năng, hiển thị `Phù hợp X%` hoặc `"Chưa đủ dữ liệu"`).
   - `src/app/(app)/projects/new/page.tsx`: Form khởi tạo nhóm đồ án với bộ chọn kỹ năng bắt buộc / ưu tiên, vai trò cần tuyển, sĩ số tối đa, hạn tuyển.
   - `src/app/(app)/projects/[id]/page.tsx`: Chi tiết nhóm đồ án, trưởng nhóm, tách biệt kỹ năng bắt buộc (trọng số 2) và ưu tiên (trọng số 1) kèm đánh dấu kỹ năng đã có / còn thiếu, danh sách thành viên hoạt động, form ứng tuyển, bảng điều khiển trưởng nhóm (duyệt/từ chối yêu cầu, xóa thành viên, chuyển quyền trưởng nhóm, đóng tuyển), liên kết `/messages` và báo cáo vi phạm.

4. **Bảng tin Tìm đồng đội & Nhóm của tôi (`src/features/recruitment/`, `src/app/(app)/recruitment/`, `src/app/(app)/my-groups/`)**:
   - `src/features/recruitment/components/recruitment-board.tsx` & `src/app/(app)/recruitment/page.tsx`: Duyệt và tạo bài đăng `seeking_group` / `recruiting_members` có nhận biết trạng thái kiểm duyệt (`pending` / `approved` / `rejected` / `hidden`), liên hệ tác giả, đóng bài và báo cáo.
   - `src/app/(app)/my-groups/page.tsx` & `my-groups-client.tsx`: Tổng hợp nhóm đồ án đã tham gia/tạo, nhóm học vượt, yêu cầu tham gia đến (chấp nhận/từ chối) & đã gửi (rút yêu cầu), cùng danh sách bài đăng tuyển thành viên của bản thân.

---

## 2. Công thức Thuật toán Gợi ý & Parity 1:1 (Không dùng LLM/AI)

- **Triển khai:** `src/features/recommendations/engine.ts` (`computeSkillMatchScore`, `rankRecommendedGroups`, `formatMatchScoreLabel`) và `src/features/recommendations/queries.ts` (`getRecommendedProjectGroups` gọi RPC PostgreSQL `public.get_recommended_project_groups`).
- **Trọng số & Quy tắc:**
  - Chỉ tính các kỹ năng đang hoạt động (`skills.is_active = true`).
  - Loại trùng theo `skill_id` ở cả phía sinh viên và phía nhóm (nếu một kỹ năng vừa có ở `required` và `preferred` thì ưu tiên `required`).
  - `required` = **2**, `preferred` = **1**.
  - `totalWeight = sum(weight of active deduplicated group skills)`.
  - `matchedWeight = sum(weight of group skills matched by active user skills)`.
  - Nếu `totalWeight === 0`: trả về `matchScore = null` (UI hiển thị **"Chưa đủ dữ liệu"**).
  - Nếu `totalWeight > 0`: `matchScore = Math.round((matchedWeight / totalWeight) * 100)`.
- **Thứ tự sắp xếp:** `matchScore DESC NULLS LAST, updatedAt DESC, id ASC`.
- **Giải thích minh bạch:** Trả về `matchedSkills` và `missingSkills` (kỹ năng bắt buộc đứng trước ưu tiên); tuyệt đối không gắn nhãn là "xác suất thành công".

---

## 3. Trạng thái Sẵn sàng Import 58 Học phần CSV (`BLK-01`)

- Tại thời điểm kiểm tra, tệp `data/unimate_hutech_cntt_courses.csv` chưa có mặt trong thư mục `data/` (**trạng thái `BLK-01`**).
- Không tự bịa dữ liệu chính thức HUTECH. Tệp mẫu `data/demo_courses_sample.csv` gồm **13 học phần mẫu** được gắn nhãn `[DEMO]` (`is_demo = true`) để kiểm thử tự động.
- Bộ parser, CLI `scripts/import-courses/import.ts` và Admin 8-step Wizard (`src/features/courses/components/course-import-wizard.tsx`) đã sẵn sàng tiếp nhận trực tiếp `data/unimate_hutech_cntt_courses.csv` ngay khi được bổ sung:
  - Hỗ trợ học phần 0 tín chỉ (`DEF001`, `DEF002`).
  - Hỗ trợ tìm kiếm không dấu tiếng Việt qua `normalizeVietnameseText`.
  - Phát hiện và từ chối/loại bỏ cột điểm cá nhân, GPA, MSSV.
  - `UPSERT` idempotent theo `(university_id, code)`.

---

## 4. Kết quả Kiểm chứng Thực tế (Sau chỉnh sửa cuối)

### 4.1. TypeScript Strict Check
Lệnh: `npm run typecheck` (`tsc --noEmit`)
- **Kết quả:** Exit code `0` (không có lỗi kiểu dữ liệu, không dùng `any`).

### 4.2. ESLint trên toàn bộ đường dẫn Member 03
Lệnh:
`npx eslint src/features/courses src/features/study-groups src/features/project-groups src/features/recruitment src/features/recommendations src/app/(app)/courses src/app/(app)/study-groups src/app/(app)/projects src/app/(app)/recruitment src/app/(app)/my-groups tests/unit/courses tests/unit/recommendations tests/unit/study-groups tests/unit/project-groups tests/integration/matching`
- **Kết quả:** Exit code `0` (0 errors, 0 warnings).

### 4.3. Unit & Integration Tests (Vitest)
Lệnh: `npm run test:unit` (`vitest run`)
- **Kết quả:** `8 passed (8)` test files, `38 passed (38)` tests trong `3.16s`:
  - `tests/unit/recommendations/engine.test.ts` (7 tests)
  - `tests/unit/study-groups/validation.test.ts` (4 tests)
  - `tests/unit/security/moderation-admin.test.ts` (3 tests)
  - `tests/unit/project-groups/validation.test.ts` (3 tests)
  - `tests/unit/chat/state.test.ts` (5 tests)
  - `tests/unit/auth-security/security.test.ts` (6 tests)
  - `tests/integration/matching/matching-flow.test.ts` (4 tests)
  - `tests/unit/courses/parser.test.ts` (6 tests)

### 4.4. Dry-run CLI Import trên dữ liệu mẫu `[DEMO]`
Lệnh: `npm run import:courses -- --file data/demo_courses_sample.csv --demo --dry-run`
- **Kết quả:** Exit code `0`
  - `Tong dong du lieu: 13 | Hop le: 13 | Loi: 0 | Ma trung: 0`
  - `Tong tin chi: 40 | Tin chi khong tinh GDTC & GDQP: 39 | So hoc phan GDQP: 2`
  - `Ket qua dry-run: San sang UPSERT 13 hoc phan (skipped=0, errors=0).`
