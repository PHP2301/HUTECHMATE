import Link from "next/link";
import { money } from "@/features/market/model";
export const metadata = { title: "Xem thử thanh toán", robots: { index: false } };
export default async function Demo({ searchParams }: { searchParams: Promise<{ amount?: string }> }) {
  const n = Number((await searchParams).amount);
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center gap-5 px-6 text-center">
      <h1 className="text-3xl font-bold text-primary">UniMate · Ví thử</h1>
      <b className="text-2xl">{Number.isSafeInteger(n) && n > 0 ? money(n) : "Số tiền không hợp lệ"}</b>
      <p>Đây là bản xem trước theo mã QR. Chưa đặt đơn và không có giao dịch ngân hàng.</p>
      <p>Quay lại giỏ hàng trên thiết bị ban đầu để xác nhận.</p>
      <Link className="text-primary" href="/market">
        Về Chợ sinh viên
      </Link>
    </main>
  );
}
