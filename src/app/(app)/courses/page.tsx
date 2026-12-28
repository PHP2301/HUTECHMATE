import Link from "next/link";
import { PageTransition } from "@/components/motion/page-transition";
import { BookOpen, Plus } from "lucide-react";
import { CampusHeader } from "@/components/shared/campus-header";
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
        <CampusHeader icon={BookOpen} title="Học phần & Nhóm học vượt" detail="Tìm học phần theo mã môn, tín chỉ hoặc nhóm đang mở.">
          <Button asChild size="sm">
            <Link href="/study-groups/new" aria-label="Tạo nhóm học vượt"><Plus className="size-4" aria-hidden /><span className="hidden sm:inline">Tạo nhóm học vượt</span></Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="hidden md:inline-flex">
            <Link href="/projects">Tìm nhóm đồ án</Link>
          </Button>
        </CampusHeader>

        <CoursesBrowser
          courses={courseResult.items}
          studyGroups={studyGroupResult.items}
          isAuthenticated={Boolean(user)}
        />
      </div>
    </PageTransition>
  );
}
