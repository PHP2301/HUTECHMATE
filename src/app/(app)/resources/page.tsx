import { CampusCatalog } from "@/features/campus/catalog";

export const metadata = { title: "Tài liệu học phần" };

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; review?: string }>;
}) {
  const params = await searchParams;
  return <CampusCatalog kind="resources" courseCode={params.course} review={params.review === "1"} />;
}
