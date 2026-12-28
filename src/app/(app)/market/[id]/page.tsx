import { notFound } from "next/navigation";
import { requireAuthPage } from "@/lib/auth/guards";
import { ProductPage } from "@/features/market/detail";
import { readBoard } from "@/features/market/actions";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAuthPage();
  const data = await readBoard("shop");
  const p = data?.products.find((row) => row.id === id);
  if (!data || !p) notFound();
  return (
    <ProductPage
      key={id}
      p={p}
      own={p.seller === user.userId}
      similar={data.products
        .filter((a) => a.category === p.category && a.available && a.id !== id)
        .slice(0, 3)}
      reviews={data.feedback.filter((r) => r.product === id)}
    />
  );
}
