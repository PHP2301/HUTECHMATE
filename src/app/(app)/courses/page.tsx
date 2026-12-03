import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { CoursesBrowser } from "@/features/courses/components/courses-browser";
import { listCourses } from "@/features/courses/queries";
import { listStudyGroups } from "@/features/study-groups/queries";
import { getVerifiedUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

interface CoursesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const params = await searchParams;
  const tabParam = readSingleParam(params.tab) === "groups" ? "groups" : "courses";
  const query = readSingleParam(params.q);
  const creditsParam = readSingleParam(params.credits) || "all";
  const categoryParam = readSingleParam(params.category) || "all";
  const onlyRecruiting = readSingleParam(params.recruiting) === "1";
  const page = Math.max(1, Number(readSingleParam(params.page)) || 1);
  const pageSize = 20;

  const user = await getVerifiedUser();

  const [courseResult, studyGroupResult] = await Promise.all([
    listCourses({
      query,
      credits: creditsParam === "all" ? undefined : creditsParam,
      category: categoryParam === "all" ? undefined : (categoryParam as never),
      onlyRecruiting,
      page: tabParam === "courses" ? page : 1,
      pageSize,
    }),
    listStudyGroups(
      {
        query,
        page: tabParam === "groups" ? page : 1,
        pageSize,
      },
      user?.userId,
    ),
  ]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          title="Học phần & Nhóm học vượt"
          description="Tra cứu danh mục học phần trong hệ thống, xem các nhóm tập hợp nhu cầu học vượt / học lại / cải thiện hoặc chuyển sang nhóm đồ án."
          breadcrumbs={[
            { label: "Trang chủ", href: "/dashboard" },
            { label: "Học phần" },
          ]}
          actions={
            <Button asChild size="sm">
              <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
            </Button>
          }
        />

        <CoursesBrowser
          courses={courseResult.items}
          totalCourses={courseResult.total}
          studyGroups={studyGroupResult.items}
          totalStudyGroups={studyGroupResult.total}
          page={page}
          pageSize={pageSize}
          initialTab={tabParam}
          initialQuery={query}
          initialCredits={creditsParam}
          initialCategory={categoryParam}
          initialOnlyRecruiting={onlyRecruiting}
          isAuthenticated={Boolean(user)}
        />
      </div>
    </PageTransition>
  );
}
