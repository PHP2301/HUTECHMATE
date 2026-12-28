"use server";
import { requireActiveActionAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Board } from "./model";
export async function readBoard(mode: "thread" | "shop" | "admin", thread?: string): Promise<Board | null> {
  const user = await requireActiveActionAuth();
  if (!user.ok || (mode === "admin" && user.data.role !== "admin")) return null;
  const client = await createSupabaseServerClient();
  const result = await client?.rpc("shop_read", { mode, thread: thread ?? null });
  return result?.data ?? null;
}
export async function change(op: string, args: Record<string, unknown>) {
  const user = await requireActiveActionAuth();
  const client = await createSupabaseServerClient();
  if (!client || !user.ok) return "Vui lòng đăng nhập lại.";
  const { error } = await client.rpc("shop_change", { op, args });
  if (!error) return "";
  if (error.message === "stale_cart")
    return "Giá, số lượng hoặc trạng thái đã thay đổi. Kiểm tra lại giỏ hàng.";
  if (error.code === "23505") return "Nội dung này đã tồn tại.";
  return "Không thể lưu. Kiểm tra dữ liệu, quyền thao tác và trạng thái hiện tại.";
}
