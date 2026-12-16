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
  const requestedPage = Number(readSingleParam(params.page));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const pageSize = tabParam === "groups" ? 6 : 5;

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
      <div className="space-y-4">
        <PageHeader
          title="Học phần & Nhóm học vượt"
          breadcrumbs={[
            { label: "Trang chủ", href: "/dashboard" },
            { label: "Học phần" },
          ]}
          actions={
            <>
              <Button asChild size="sm">
                <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/projects">Tìm nhóm đồ án</Link>
              </Button>
            </>
          }
        />

        <CoursesBrowser
          courses={courseResult.items}
          totalCourses={courseResult.total}
          studyGroups={studyGroupResult.items}
          totalStudyGroups={studyGroupResult.total}
          page={tabParam === "groups" ? studyGroupResult.page : courseResult.page}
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
