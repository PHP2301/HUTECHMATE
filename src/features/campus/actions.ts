"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { vietnamDate } from "@/features/project-groups/schemas";
import { submission } from "./model";

const command = z.union([
  submission,
  z.object({ id: z.uuid(), kind: z.enum(["remove", "published", "rejected"]) }),
]);

export async function changeCampusItem(input: unknown) {
  const request = command.safeParse(input);
  if (!request.success) return "Kiểm tra tiêu đề, học phần hoặc ngày và liên kết HTTPS.";
  const user = await getVerifiedUser();
  const client = await createSupabaseServerClient();
  if (!client || user?.accountStatus !== "active") return "Vui lòng đăng nhập lại.";
  const item = request.data;
  const table = client.from("campus_items");
  if (item.kind === "resources" || item.kind === "events") {
    if (item.kind === "events" && item.date < vietnamDate()) return "Chọn ngày hôm nay hoặc muộn hơn.";
    const { error } = await table.insert({
      title: item.title,
      url: item.url,
      visibility: item.share ? "pending" : "private",
      course_id: item.kind === "resources" ? item.courseId : null,
      venue: item.kind === "events" ? item.venue || null : null,
      event_date: item.kind === "events" ? item.date : null,
    });
    if (error) return "Chưa lưu được. Hãy kiểm tra thông tin và thử lại.";
  } else {
    if (item.kind !== "remove" && user.role !== "admin") return "Bạn không có quyền duyệt.";
    let query =
      item.kind === "remove"
        ? table.delete({ count: "exact" }).eq("id", item.id)
        : table
            .update({ visibility: item.kind }, { count: "exact" })
            .eq("id", item.id)
            .eq("visibility", "pending");
    if (user.role !== "admin") query = query.eq("owner_id", user.userId);
    const { error, count } = await query;
    if (error || count !== 1) return "Không thể cập nhật mục này. Hãy tải lại trang.";
  }
  revalidatePath("/events");
  revalidatePath("/resources");
  return null;
}
