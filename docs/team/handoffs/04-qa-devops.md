# Handoff 04 — Realtime, QA & DevOps Contracts (Wave 1)

Người phụ trách: **Member 04 (Realtime, QA & DevOps Engineer)**
Phạm vi Wave 1: Hạ tầng kiểm thử & CI/CD, tài liệu triển khai, module Chat Realtime, Notifications Realtime, Moderation/Reports, Admin Dashboard backend, và bộ kiểm thử PostgreSQL RLS.

---

## 1. Cấu hình Kiểm thử & CI/CD

- **`vitest.config.ts`**:
  - Môi trường `jsdom`, plugin `@vitejs/plugin-react`, alias `@/* -> ./src/*`.
  - Quét `tests/unit/**/*.test.ts*` và `tests/integration/**/*.test.ts*` (loại trừ `tests/e2e/**`).
- **`playwright.config.ts`**:
  - `testDir: "./tests/e2e"`, `baseURL: "http://127.0.0.1:3000"`.
  - `webServer`: khởi chạy `npm run start -- -H 127.0.0.1 -p 3000` (có thể ghi đè qua `PLAYWRIGHT_WEB_SERVER_COMMAND`).
- **`.github/workflows/ci.yml`**:
  - Chạy trên push/PR nhánh `main` với Node 22: `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`.
- **Tài liệu gốc**: `LICENSE` (MIT + thông báo dữ liệu học phần/trường học thuộc quyền chủ sở hữu tương ứng), `README.md`, `docs/deployment.md`.

---

## 2. Hợp đồng Chat Realtime (`src/features/chat/`)

| File | Exports chính | Quy tắc vận hành |
|---|---|---|
| `schemas.ts` | `sendContactRequestSchema`, `respondContactRequestSchema`, `sendMessageSchema`, `markConversationReadSchema`, `cursorParamsSchema` | `clientMessageId` bắt buộc UUID; `body` 1..2000 ký tự; `intro_message` 4..400 ký tự |
| `state.ts` | `enqueueOptimisticMessage`, `markMessageSent`, `markMessageFailed`, `mergeRealtimeMessage`, `prependOlderMessages`, `reconcileMissedMessages` | Hàm thuần (pure), idempotent theo `(senderId, clientMessageId)`, giữ nguyên object reference cho lịch sử cũ |
| `queries.ts` | `listUserConversations`, `listContactRequests`, `listMessagesCursor`, `getConversationParticipantNames` | Keyset cursor `(created_at, id)` mặc định `limit = 30`, trả mảng tăng dần để render |
| `actions.ts` | `sendContactRequestAction`, `respondContactRequestAction`, `sendMessageAction`, `markConversationReadAction`, `fetchOlderMessagesAction` | Gọi RPC `accept_contact_request` và `send_message_idempotent`; trả `ActionResult<T>` |
| `use-realtime-chat.ts` | `useRealtimeChat` | Chỉ subscribe `chat:${conversationId}` đang mở; cleanup `removeChannel` khi đổi phòng/unmount; đồng bộ tin bỏ lỡ và kiểm tra `left_at IS NULL` khi `SUBSCRIBED`; phát hiện thu hồi quyền ngay lập tức |

---

## 3. Hợp đồng Notifications Realtime (`src/features/notifications/`)

- `queries.ts`: `listMyNotifications(userId, limit = 30)`, `getUnreadNotificationCount(userId)`.
- `actions.ts`: `markNotificationReadAction(notificationId)`, `markAllNotificationsReadAction()`.
- `use-realtime-notifications.ts`: `useRealtimeNotifications({ userId, initialItems })` đăng ký kênh `notifications:${userId}` với filter `recipient_id=eq.${userId}`, đồng bộ lại khi `SUBSCRIBED` và cleanup khi unmount.

---

## 4. Hợp đồng Moderation & Admin (`src/features/moderation/`, `src/features/admin/`)

- **`src/features/moderation/`**:
  - `submitReportAction`: Khi `targetType === "message"`, truy vấn qua session của người báo cáo (chịu RLS `messages_select_active_member`) để chụp `evidence_snapshot` giới hạn (tối đa 500 ký tự). Admin không có quyền đọc tin nhắn ngoài báo cáo.
  - `resolveReportAction`: Chỉ Admin (`requireAdminActionAuth`), cập nhật `reports`, ghi `moderation_logs`, gửi thông báo `report_resolved` cho người báo cáo.
- **`src/features/admin/`**:
  - `queries.ts`: `listPendingApprovals`, `listModerationLogs`, `listAdminUsers`, `listAllSkills`, `listAdminReports`.
  - `actions.ts`: `moderateEntityAction` (bắt buộc `reason` >= 4 ký tự khi `reject` hoặc `hide`, gọi RPC `moderate_entity`), `updateUserAccountStatusAction` (cấm tự khóa chính mình, ghi `moderation_logs`), `upsertSkillAction`, `toggleSkillActiveAction`.

---

## 5. Bộ kiểm thử PostgreSQL (`supabase/tests/rls_and_business_logic.sql`)

Bọc trong `BEGIN; ... ROLLBACK;` với các fixture `Student A..G` và `Admin`:
- Chặn sinh viên tự nâng quyền `user_roles`, sửa profile người khác, hoặc ghi vào `courses`.
- Xác nhận nhóm `pending` ẩn khỏi người không tạo.
- Xác nhận môn GDQP `0` tín chỉ & `UPSERT` idempotent.
- Xác nhận lock `FOR UPDATE` cho sĩ số nhóm học vượt (`target_reached` & `STUDY_GROUP_FULL`) và nhóm đồ án (`max_members`).
- Xác nhận idempotency của `send_message_idempotent`, thu hồi quyền chat ngay lập tức khi `remove_project_member`, và Admin bị chặn đọc DM riêng chưa bị báo cáo.

---

## 6. Sẵn sàng cho Wave 2 (UI + E2E)

Wave 2 (sau khi có `docs/team/handoffs/02-component-contract.md` từ Member 02) sẽ sử dụng trực tiếp các hooks/queries/actions trên để xây dựng:
- `src/app/(app)/messages/page.tsx` + UI components chat & contact requests
- `src/app/(app)/notifications/page.tsx`
- `src/app/(admin)/admin/*` (layout tách biệt, approvals, courses import wizard, skills, users, reports)
- Bộ test Vitest (`tests/unit/chat/*`, `tests/unit/security/*`) và Playwright E2E + 6-viewport responsive + screenshots (`tests/e2e/*`).
