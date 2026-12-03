"use server";

import { revalidatePath } from "next/cache";
import { requireActiveActionAuth, requireAdminActionAuth } from "@/lib/auth/guards";
import { enforceServerRateLimit } from "@/lib/security/rate-limit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";
import { resolveReportSchema, submitReportSchema } from "./schemas";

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

export async function submitReportAction(
  rawInput: unknown,
): Promise<ActionResult<{ reportId: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = submitReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin báo cáo chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const allowed = await enforceServerRateLimit("submit_report", 300, 10);
  if (!allowed) {
    return errResult("RATE_LIMITED", "Bạn gửi báo cáo quá nhanh. Vui lòng thử lại sau.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { targetType, targetId, reason, details } = parsed.data;
  const cleanReason = sanitizePlainText(reason, 120);
  const cleanDetails = details ? sanitizePlainText(details, 1000) : null;

  let evidenceSnapshot: Record<string, string> = {};

  if (targetType === "message") {
    // Query using the reporter's own RLS session: only active conversation members can snapshot a reported message.
    const { data: msg } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, body, created_at")
      .eq("id", targetId)
      .maybeSingle();

    if (!msg) {
      return errResult(
        "FORBIDDEN",
        "Không tìm thấy tin nhắn hoặc bạn không có quyền báo cáo tin nhắn này.",
      );
    }

    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", msg.sender_id)
      .maybeSingle();

    evidenceSnapshot = {
      messageId: msg.id,
      conversationId: msg.conversation_id,
      senderId: msg.sender_id,
      senderDisplayName: senderProfile?.display_name ?? "Sinh viên",
      bodyExcerpt: sanitizePlainText(msg.body, 500),
      createdAt: msg.created_at,
    };
  } else if (targetType === "study_group") {
    const { data: sg } = await supabase
      .from("study_groups")
      .select("id, title")
      .eq("id", targetId)
      .maybeSingle();
    if (!sg) {
      return errResult("NOT_FOUND", "Không tìm thấy nhóm học vượt.");
    }
    evidenceSnapshot = { targetId: sg.id, title: sanitizePlainText(sg.title, 140) };
  } else if (targetType === "project_group") {
    const { data: pg } = await supabase
      .from("project_groups")
      .select("id, title")
      .eq("id", targetId)
      .maybeSingle();
    if (!pg) {
      return errResult("NOT_FOUND", "Không tìm thấy nhóm đồ án.");
    }
    evidenceSnapshot = { targetId: pg.id, title: sanitizePlainText(pg.title, 140) };
  } else if (targetType === "recruitment_post") {
    const { data: rp } = await supabase
      .from("recruitment_posts")
      .select("id, title")
      .eq("id", targetId)
      .maybeSingle();
    if (!rp) {
      return errResult("NOT_FOUND", "Không tìm thấy bài đăng tuyển thành viên.");
    }
    evidenceSnapshot = { targetId: rp.id, title: sanitizePlainText(rp.title, 140) };
  } else if (targetType === "profile") {
    const { data: prof } = await supabase
      .from("profiles")
      .select("id, display_name")
      .eq("id", targetId)
      .maybeSingle();
    if (!prof) {
      return errResult("NOT_FOUND", "Không tìm thấy hồ sơ người dùng.");
    }
    evidenceSnapshot = { targetId: prof.id, displayName: sanitizePlainText(prof.display_name, 80) };
  }

  const { data: inserted, error } = await supabase
    .from("reports")
    .insert({
      reporter_id: auth.data.userId,
      target_type: targetType,
      target_id: targetId,
      reason: cleanReason,
      details: cleanDetails,
      evidence_snapshot: evidenceSnapshot,
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return errResult("INTERNAL_ERROR", "Không thể gửi báo cáo vi phạm.");
  }

  revalidatePath("/admin/reports");
  return okResult({ reportId: inserted.id });
}

export async function resolveReportAction(
  rawInput: unknown,
): Promise<ActionResult<{ reportId: string; status: "reviewing" | "resolved" | "dismissed" }>> {
  const auth = await requireAdminActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = resolveReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return errResult(
      "VALIDATION_ERROR",
      "Thông tin xử lý báo cáo chưa hợp lệ.",
      zodFieldErrors(parsed.error.issues),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const cleanNote = sanitizePlainText(parsed.data.note, 500);
  if (cleanNote.length < 4) {
    return errResult("VALIDATION_ERROR", "Ghi chú xử lý phải có ít nhất 4 ký tự.", {
      note: ["Ghi chú xử lý phải có ít nhất 4 ký tự."],
    });
  }

  const { data: updated, error } = await supabase
    .from("reports")
    .update({
      status: parsed.data.status,
      handled_by: auth.data.userId,
      resolution_note: cleanNote,
      handled_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.reportId)
    .select("id, reporter_id, target_type, target_id")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái báo cáo.");
  }
  if (!updated) {
    return errResult("NOT_FOUND", "Không tìm thấy báo cáo cần xử lý.");
  }

  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    await adminClient.from("moderation_logs").insert({
      actor_id: auth.data.userId,
      target_type: "report",
      target_id: updated.id,
      action: parsed.data.status === "dismissed" ? "dismiss_report" : "resolve_report",
      reason: cleanNote,
    });

    if (parsed.data.status === "resolved" || parsed.data.status === "dismissed") {
      await adminClient.from("notifications").insert({
        recipient_id: updated.reporter_id,
        type: "report_resolved",
        title: "Báo cáo vi phạm đã được xử lý",
        body: `Báo cáo của bạn đã được Admin xử lý (${parsed.data.status === "resolved" ? "Đã xử lý" : "Đã bác bỏ"}): ${cleanNote}`,
        link_path: "/notifications",
        metadata: { report_id: updated.id },
      });
    }
  }

  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  revalidatePath("/notifications");
  return okResult({ reportId: updated.id, status: parsed.data.status });
}
