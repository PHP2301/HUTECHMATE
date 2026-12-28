import { MarketPage } from "@/features/market/page";
export const metadata = { title: "Chợ sinh viên" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ orders?: string; cart?: string }>;
}) {
  const q = await searchParams;
  return (
    <MarketPage
      first={
        q.cart ? "Giỏ hàng" : q.orders === "buy" ? "Đơn mua" : q.orders === "sell" ? "Đơn bán" : undefined
      }
    />
  );
}
