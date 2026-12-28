import { CampusCatalog } from "@/features/campus/catalog";

export const metadata = { title: "Sự kiện và hạn tuyển" };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string }>;
}) {
  return <CampusCatalog kind="events" review={(await searchParams).review === "1"} />;
}
