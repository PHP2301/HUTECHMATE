"use server";

import { revalidatePath } from "next/cache";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import type { ChatMessageItem } from "@/types/domain";
import { listMessagesCursor, type MessagePageResult } from "./queries";
import {
  cursorParamsSchema,
  markConversationReadSchema,
  respondContactRequestSchema,
  sendContactRequestSchema,
  sendMessageSchema,
} from "./schemas";

function zodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    map[key] = [...(map[key] ?? []), issue.message];
  }
  return map;
}

interface RawMessageRpcRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  client_message_id: string;
  body: string;
  created_at: string;
}

export async function sendContactRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = sendContactRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin yêu cầu liên hệ chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const { recipientId, message } = parsed.data;
  if (recipientId === auth.data.userId) {
    return errResult("VALIDATION_ERROR", "Bạn không thể gửi yêu cầu liên hệ cho chính mình.");
  }

  const allowed = await enforceServerRateLimit("send_contact_request", 300, 10);
  if (!allowed) {
    return errResult("RATE_LIMITED", "Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data: recipient } = await supabase
    .from("profiles")
    .select("id, account_status")
    .eq("id", recipientId)
    .maybeSingle();

  if (!recipient || recipient.account_status !== "active") {
    return errResult("NOT_FOUND", "Không tìm thấy sinh viên nhận yêu cầu.");
  }

  const directKey =
    auth.data.userId < recipientId
      ? `${auth.data.userId}:${recipientId}`
      : `${recipientId}:${auth.data.userId}`;

  const { data: existingConv } = await supabase
    .from("conversations")
    .select("id")
    .eq("direct_key", directKey)
    .maybeSingle();

  if (existingConv) {
    return errResult("CONFLICT", "Hai bạn đã có cuộc trò chuyện trực tiếp.");
  }

  const cleanMessage = sanitizePlainText(message, 400);
  if (cleanMessage.length < 4) {
    return errResult("VALIDATION_ERROR", "Lời nhắn làm quen phải có ít nhất 4 ký tự.");
  }

  const { data: inserted, error } = await supabase
    .from("contact_requests")
    .insert({
      requester_id: auth.data.userId,
      recipient_id: recipientId,
      intro_message: cleanMessage,
      recruitment_post_id: parsed.data.postId ?? null,
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !inserted) {
    if (error?.message.includes("POST_CLOSED")) {
      return errResult("CONFLICT", "Bài đăng đã đóng hoặc không còn hiển thị.");
    }
    if (error?.code === "23505") {
      return errResult("CONFLICT", "Đã có yêu cầu liên hệ đang chờ phản hồi giữa hai bạn.");
    }
    return errResult("INTERNAL_ERROR", "Không thể gửi yêu cầu liên hệ.");
  }

  revalidatePath("/messages");
  return okResult({ requestId: inserted.id });
}

export async function cancelContactRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) return auth;
  const parsed = respondContactRequestSchema.pick({ requestId: true }).safeParse(rawInput);
  if (!parsed.success) return errResult("VALIDATION_ERROR", "Lời mời không hợp lệ.");
  const supabase = await createSupabaseServerClient();
  if (!supabase) return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");

  const { data, error } = await supabase
    .from("contact_requests")
    .update({ status: "cancelled", responded_at: new Date().toISOString() })
    .eq("id", parsed.data.requestId)
    .eq("requester_id", auth.data.userId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) return errResult("INTERNAL_ERROR", "Không thể hủy lời mời.");
  if (!data) return errResult("CONFLICT", "Lời mời đã được xử lý hoặc không còn tồn tại.");
  revalidatePath("/messages");
  return okResult({ requestId: parsed.data.requestId });
}

export async function respondContactRequestAction(
  rawInput: unknown,
): Promise<ActionResult<{ conversationId: string | null; status: "accepted" | "rejected" }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = respondContactRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Dữ liệu phản hồi không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { requestId, accept } = parsed.data;

  if (accept) {
    const { data: convId, error } = await supabase.rpc("accept_contact_request", {
      p_request_id: requestId,
    });

    if (error || !convId) {
      const msg = error?.message ?? "";
      if (msg.includes("FORBIDDEN")) {
        return errResult("FORBIDDEN", "Bạn không có quyền phản hồi yêu cầu này.");
      }
      if (msg.includes("CONTACT_REQUEST_NOT_FOUND")) {
        return errResult("NOT_FOUND", "Không tìm thấy yêu cầu liên hệ.");
      }
      if (msg.includes("REQUEST_NOT_PENDING")) {
        return errResult("CONFLICT", "Yêu cầu này đã được xử lý trước đó.");
      }
      return errResult("INTERNAL_ERROR", "Không thể chấp nhận yêu cầu liên hệ.");
    }

    revalidatePath("/messages");
    revalidatePath("/notifications");
    return okResult({ conversationId: String(convId), status: "accepted" });
  }

  const { data: updated, error } = await supabase
    .from("contact_requests")
    .update({ status: "rejected", responded_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("recipient_id", auth.data.userId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể từ chối yêu cầu liên hệ.");
  }
  if (!updated) {
    return errResult("CONFLICT", "Yêu cầu không tồn tại hoặc đã được xử lý.");
  }

  revalidatePath("/messages");
  return okResult({ conversationId: null, status: "rejected" });
}

export async function sendMessageAction(
  rawInput: unknown,
): Promise<ActionResult<ChatMessageItem>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = sendMessageSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Tin nhắn không hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const cleanBody = sanitizePlainText(parsed.data.body, 2000);
  if (cleanBody.length === 0) {
    return errResult("VALIDATION_ERROR", "Nội dung tin nhắn không được để trống.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase.rpc("send_message_idempotent", {
    p_conversation_id: parsed.data.conversationId,
    p_client_message_id: parsed.data.clientMessageId,
    p_body: cleanBody,
  });

  if (error || !data) {
    const msg = error?.message ?? "";
    if (msg.includes("FORBIDDEN")) {
      return errResult(
        "FORBIDDEN",
        "Bạn không còn là thành viên hoạt động của cuộc trò chuyện này.",
      );
    }
    if (msg.includes("RATE_LIMITED")) {
      return errResult("RATE_LIMITED", "Bạn gửi tin nhắn quá nhanh. Vui lòng đợi vài giây.");
    }
    if (msg.includes("UNAUTHENTICATED")) {
      return errResult("UNAUTHENTICATED", "Phiên đăng nhập đã hết hạn.");
    }
    return errResult("INTERNAL_ERROR", "Không thể gửi tin nhắn. Vui lòng thử lại.");
  }

  const row = (Array.isArray(data) ? data[0] : data) as RawMessageRpcRow | undefined;
  if (!row?.id) return errResult("INTERNAL_ERROR", "Chưa xác nhận được tin nhắn.");
  return okResult({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderName: auth.data.displayName,
    clientMessageId: row.client_message_id,
    body: row.body,
    createdAt: row.created_at,
    deliveryState: "sent",
  });
}

export async function markConversationReadAction(
  rawInput: unknown,
): Promise<ActionResult<{ conversationId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = markConversationReadSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult("VALIDATION_ERROR", "Phòng trò chuyện không hợp lệ.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { error } = await supabase
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", parsed.data.conversationId)
    .eq("user_id", auth.data.userId)
    .is("left_at", null);

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái đã đọc.");
  }

  return okResult({ conversationId: parsed.data.conversationId });
}

export async function fetchOlderMessagesAction(
  rawInput: unknown,
): Promise<ActionResult<MessagePageResult>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = cursorParamsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult("VALIDATION_ERROR", "Tham số phân trang không hợp lệ.");
  }

  const page = await listMessagesCursor(
    parsed.data.conversationId,
    parsed.data.beforeCreatedAt,
    parsed.data.beforeId,
    parsed.data.limit,
  );
  return okResult(page);
}
