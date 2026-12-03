import { redirect } from "next/navigation";
import { getVerifiedUser } from "./session";
import type { AuthenticatedContext } from "@/types/domain";
import { errResult, type ActionResult } from "@/types/actions";

export async function requireAuthPage(redirectTo = "/login"): Promise<AuthenticatedContext> {
  const ctx = await getVerifiedUser();
  if (!ctx) {
    redirect(redirectTo);
  }
  if (ctx.accountStatus !== "active") {
    redirect("/login?reason=suspended");
  }
  return ctx;
}

export async function requireAdminPage(): Promise<AuthenticatedContext> {
  const ctx = await requireAuthPage("/login");
  if (ctx.role !== "admin") {
    redirect("/dashboard?error=forbidden");
  }
  return ctx;
}

export async function requireActiveActionAuth(): Promise<ActionResult<AuthenticatedContext>> {
  const ctx = await getVerifiedUser();
  if (!ctx) {
    return errResult("UNAUTHENTICATED", "Vui lòng đăng nhập để thực hiện thao tác này.");
  }
  if (ctx.accountStatus !== "active") {
    return errResult("FORBIDDEN", "Tài khoản của bạn hiện không ở trạng thái hoạt động.");
  }
  return { ok: true, data: ctx };
}

export async function requireAdminActionAuth(): Promise<ActionResult<AuthenticatedContext>> {
  const auth = await requireActiveActionAuth();
  if (!auth.ok) {
    return auth;
  }
  if (auth.data.role !== "admin") {
    return errResult("FORBIDDEN", "Bạn không có quyền quản trị để thực hiện thao tác này.");
  }
  return auth;
}
