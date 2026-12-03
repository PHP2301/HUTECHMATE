"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errResult, okResult, type ActionResult } from "@/types/actions";

const notificationIdSchema = z.string().uuid("Mã thông báo không hợp lệ.");

export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const parsed = notificationIdSchema.safeParse(notificationId);
  if (!parsed.success) {
    return errResult("VALIDATION_ERROR", "Mã thông báo không hợp lệ.");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("recipient_id", auth.data.userId)
    .select("id")
    .maybeSingle();

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể cập nhật trạng thái thông báo.");
  }
  if (!data) {
    return errResult("NOT_FOUND", "Không tìm thấy thông báo.");
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return okResult({ id: data.id });
}

export async function markAllNotificationsReadAction(): Promise<
  ActionResult<{ updatedCount: number }>
> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return errResult("CONFIGURATION_ERROR", "Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("recipient_id", auth.data.userId)
    .eq("is_read", false)
    .select("id");

  if (error) {
    return errResult("INTERNAL_ERROR", "Không thể đánh dấu tất cả thông báo là đã đọc.");
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return okResult({ updatedCount: (data ?? []).length });
}
