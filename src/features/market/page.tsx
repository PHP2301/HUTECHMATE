import { requireAdminPage, requireAuthPage } from "@/lib/auth/guards";
import { readBoard } from "./actions";
import { Market } from "./market";
export async function MarketPage({ admin = false, first, sandbox }: {
  first?: string; admin?: boolean; sandbox?: { invoice: string; result?: string };
}) {
  const user = await (admin ? requireAdminPage() : requireAuthPage());
  const board = await readBoard(admin ? "admin" : "shop");
  if (!board) return <h1 role="alert">Chợ sinh viên tạm thời chưa khả dụng. Vui lòng thử lại sau.</h1>;
  return <Market first={first} admin={admin} me={user.userId} initial={board} sandbox={sandbox} />;
}
