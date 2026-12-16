import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { CoursesBrowser } from "@/features/courses/components/courses-browser";
import { listCourses } from "@/features/courses/queries";
import { listStudyGroups } from "@/features/study-groups/queries";
import { getVerifiedUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await getVerifiedUser();

  const [courseResult, studyGroupResult] = await Promise.all([
    listCourses({}, true),
    listStudyGroups({}, user?.userId, true),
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
          studyGroups={studyGroupResult.items}
          isAuthenticated={Boolean(user)}
        />
      </div>
    </PageTransition>
  );
}
