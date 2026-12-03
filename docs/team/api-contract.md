# UniMate — API & Action Contract

Mọi Server Action và Route Handler đều trả về định dạng chuẩn hóa:

```ts
export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code:
          | "UNAUTHENTICATED"
          | "FORBIDDEN"
          | "VALIDATION_ERROR"
          | "NOT_FOUND"
          | "CONFLICT"
          | "RATE_LIMITED"
          | "CONFIGURATION_ERROR"
          | "INTERNAL_ERROR";
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };
```

---

## 1. Auth & Profile (`src/features/auth/`, `src/features/profile/`)

| Action / Route | Input (Zod) | Quyền | Output / Ghi chú |
|---|---|---|---|
| `loginAction(input)` | `{ email, password }` | Public | Xác thực qua `supabase.auth.signInWithPassword`, kiểm tra trạng thái tài khoản (`active`), trả redirect `/dashboard` hoặc `/onboarding` |
| `registerAction(input)` | `{ email, password, confirmPassword, displayName, acceptTerms }` | Public | Kiểm tra domain (nếu `ALLOWED_STUDENT_EMAIL_DOMAINS` được cấu hình), gọi `supabase.auth.signUp` |
| `logoutAction()` | — | Auth | `supabase.auth.signOut()`, redirect `/login` |
| `forgotPasswordAction(input)` | `{ email }` | Public | Gửi email đặt lại mật khẩu qua `resetPasswordForEmail` |
| `resetPasswordAction(input)` | `{ password, confirmPassword }` | Recovery session | Gọi `supabase.auth.updateUser({ password })` |
| `GET /auth/callback` | `?code=...&next=...` | Public | Exchange code -> session, kiểm tra safe relative redirect `next` (chống open redirect) |
| `completeOnboardingAction(input)` | `{ displayName, universityId, facultyId, majorId, academicYear, preferredRole, interestedProjectType, skillIds[], bio?, githubUrl?, portfolioUrl? }` | Student/Admin | Cập nhật `profiles` + `user_skills` (tối đa 20 kỹ năng), đặt `onboarding_completed = true`. **Tuyệt đối không nhận/ghi `role`.** |
| `updateProfileAction(input)` | Tương tự onboarding + thông tin riêng tư (`studentCode?`, `phone?`) | Owner | Cập nhật `profiles`, `profile_private`, `user_skills`. |
| `requestAccountDeletionAction()` | `{ confirmationText }` | Owner | Đánh dấu yêu cầu xóa / vô hiệu hóa theo quy trình an toàn. |

---

## 2. Courses & Import (`src/features/courses/`)

| Action / Function | Input | Quyền | Output / Ghi chú |
|---|---|---|---|
| `listCourses(filter)` | `{ query?, credits?, category?, onlyRecruiting?, page, pageSize }` | Public/Auth | Tìm kiếm không dấu/có dấu qua `normalizeVietnameseText` + `search_text`, trả kèm `active_study_group_count` |
| `getCourseById(id)` | `uuid` | Public/Auth | Chi tiết học phần + danh sách nhóm học vượt `approved` |
| `previewCourseImportAction(rows, mapping)` | Mảng dòng đã parse | Admin | Phát hiện trùng mã, thiếu cột, `credits < 0`, cột điểm cá nhân bị từ chối |
| `commitCourseImportAction(batchInput)` | `{ fileName, fileType, rows[] }` | Admin | Ghi `import_batches` + `UPSERT` idempotent theo `(university_id, code)` |
| `toggleCourseStudyGroupAction(courseId, allow)` | `{ courseId, allow }` | Admin | Bật/tắt quyền tạo nhóm học vượt cho học phần |

---

## 3. Study Groups (`src/features/study-groups/`)

| Action / RPC | Input | Quyền | Output / Ghi chú |
|---|---|---|---|
| `createStudyGroupAction(input)` | `{ courseId, termId, title, demandReason, targetSize, maxSize, description }` | Active Auth | Bắt buộc chọn `courseId` từ DB (`allow_study_group = true`). Nếu `CMP436`/`CMP497`, trả `CONFLICT` kèm hướng dẫn chuyển sang `/projects/new`. Rate limit server-side. Tạo trạng thái `moderation_status = 'pending'`. |
| `joinStudyGroupAction(groupId)` | `uuid` | Active Auth | Gọi RPC `join_study_group(groupId)`: lock row `FOR UPDATE`, kiểm tra `approved`, không cho trùng, tự chuyển `operational_status = 'target_reached'` khi đủ sĩ số mục tiêu, chặn vượt `max_size`. |
| `leaveStudyGroupAction(groupId)` | `uuid` | Member | Gọi RPC `leave_study_group(groupId)`: xóa thành viên, tính lại sĩ số & `operational_status`. |

---

## 4. Project Groups, Recruitment & Recommendations (`src/features/project-groups/`, `recruitment/`, `recommendations/`)

| Action / RPC | Input | Quyền | Output / Ghi chú |
|---|---|---|---|
| `createProjectGroupAction(input)` | `{ title, projectType, majorId, termId, courseId?, summary, maxMembers, recruitingRoles[], deadline?, requiredSkillIds[], preferredSkillIds[] }` | Active Auth | Gọi RPC `create_project_group_with_leader`: tạo nhóm `pending`, thêm người tạo làm `leader`, ghi `project_required_skills` + tạo phòng chat nhóm. |
| `submitJoinRequestAction(input)` | `{ projectGroupId, desiredRole, message }` | Active Auth | Chặn gửi trùng `pending`, chặn nhóm đã đủ/đóng/chưa duyệt. |
| `acceptJoinRequestAction(requestId)` | `uuid` | Group Leader | Gọi RPC `accept_join_request`: transaction `FOR UPDATE`, kiểm tra `max_members`, thêm thành viên, thêm vào phòng chat nhóm, cập nhật `status = 'accepted'`, tạo thông báo. |
| `rejectJoinRequestAction(requestId)` | `uuid` | Group Leader | Gọi RPC `reject_join_request`: cập nhật `rejected`, tạo thông báo. |
| `leaveProjectGroupAction(groupId)` | `uuid` | Member (non-sole leader) | Gọi RPC `leave_project_group`: đánh dấu rời nhóm & thu hồi quyền phòng chat ngay lập tức. |
| `removeProjectMemberAction(groupId, userId)` | `{ groupId, userId }` | Group Leader | Gọi RPC `remove_project_member`: thu hồi thành viên + quyền phòng chat. |
| `transferLeadershipAction(groupId, newLeaderId)` | `{ groupId, newLeaderId }` | Group Leader | Gọi RPC `transfer_project_leadership`. |
| `createRecruitmentPostAction(input)` | `{ postType, projectGroupId?, title, content, majorId, projectType }` | Active Auth | Tạo bài đăng `moderation_status = 'pending'`. |
| `getRecommendedProjectGroups(filter)` | `{ projectType?, majorId?, page, pageSize }` | Active Auth | Gọi RPC `get_recommended_project_groups` (trọng số Required=2, Preferred=1; trả `match_score`, `matched_skills`, `missing_skills`). |

---

## 5. Chat, Notifications, Moderation & Admin (`src/features/chat/`, `notifications/`, `admin/`, `moderation/`)

| Action / RPC | Input | Quyền | Output / Ghi chú |
|---|---|---|---|
| `sendContactRequestAction(recipientId, message)` | `{ recipientId, message }` | Active Auth | Tạo yêu cầu chat riêng `pending` + thông báo. |
| `respondContactRequestAction(requestId, accept)` | `{ requestId, accept }` | Recipient | Nếu chấp nhận -> RPC `accept_contact_request` tạo conversation `direct` với `direct_key` chuẩn hóa. |
| `listMessages(conversationId, cursor?)` | `{ conversationId, beforeCreatedAt?, beforeId?, limit }` | Conversation Member | Phân trang cursor giảm dần theo `(created_at, id)`. |
| `sendMessageAction(input)` | `{ conversationId, clientMessageId, body }` | Active Conversation Member | Gọi RPC `send_message_idempotent`: kiểm tra `left_at IS NULL`, rate-limit, insert idempotent theo `(conversation_id, sender_id, client_message_id)`. |
| `moderateEntityAction(input)` | `{ targetType, targetId, action, reason? }` | Admin | Bắt buộc `reason` khi `reject` hoặc `hide`. Ghi `moderation_logs` + tạo `notifications` cho chủ sở hữu. |
| `submitReportAction(input)` | `{ targetType, targetId, reason, details? }` | Active Auth | Tạo bản ghi `reports` (`pending`). |
| `resolveReportAction(reportId, status, note)` | `{ reportId, status, note }` | Admin | Cập nhật `reports` + ghi `moderation_logs`. |
