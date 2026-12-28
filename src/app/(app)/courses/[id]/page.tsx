import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowRight, BookOpen, LibraryBig } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { CampusHeader } from "@/components/shared/campus-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CourseStudyGroupsSection } from "@/features/courses/components/course-study-groups-section";
import { getCourseById } from "@/features/courses/queries";
import { getVerifiedUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

interface CourseDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { id } = await params;
  const user = await getVerifiedUser();
  const detail = await getCourseById(id, user?.userId);

  if (!detail) {
    notFound();
  }

  const { course, studyGroups } = detail;
  const isProjectCourse = course.linkedProjectType !== null;

  return (
    <PageTransition>
      <div className="space-y-6">
        <CampusHeader
          icon={BookOpen}
          title={course.name}
          detail={course.code + " · " + course.credits + " tín chỉ"}
        >
          <Button asChild variant="outline" size="sm">
            <Link href={"/resources?course=" + encodeURIComponent(course.code)}>
              <LibraryBig className="size-4" aria-hidden />
              Tài liệu
            </Link>
          </Button>
          {isProjectCourse ? (
            <Button asChild size="sm">
              <Link href={`/projects/new?type=${course.linkedProjectType}`}>
                <span>Tạo nhóm đồ án</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : course.allowStudyGroup ? (
            <Button asChild size="sm">
              <Link href={`/study-groups/new?courseId=${course.id}`}>
                <span>Mở nhóm học vượt</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </CampusHeader>

        {(isProjectCourse || !course.allowStudyGroup) && (
          <Card className="border-warning/30 bg-warning/10">
            <CardContent className="flex flex-col gap-3 p-4 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isProjectCourse
                    ? "Tìm đồng đội cho học phần này trong mục Đồ án."
                    : "Học phần này đang tạm tắt mở nhóm học vượt."}
                </span>
              </div>
              {isProjectCourse && (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/projects?type=${course.linkedProjectType}`}>Xem nhóm đồ án</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <aside
            aria-label="Thông tin học phần"
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
                Học phần
              </Link>
              <Badge variant="primary" className="font-mono">
                {course.code}
              </Badge>
              {course.isDemo && <Badge variant="warning">Dữ liệu mẫu</Badge>}
            </div>
            <dl className="mt-3 divide-y divide-border text-sm">
              <div className="flex items-start justify-between gap-2 py-2">
                <dt className="text-text-secondary">Tín chỉ</dt>
                <dd className="font-semibold">{course.credits}</dd>
              </div>
              <div className="flex items-start justify-between gap-2 py-2">
                <dt className="text-text-secondary">Chương trình</dt>
                <dd className="min-w-0 wrap-anywhere text-right font-semibold">
                  {course.curriculumVersion}
                </dd>
              </div>
              {course.recommendedSemester !== null && (
                <div className="flex items-start justify-between gap-2 py-2">
                  <dt className="text-text-secondary">Học kỳ gợi ý</dt>
                  <dd className="font-semibold">{course.recommendedSemester}</dd>
                </div>
              )}
            </dl>
          </aside>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-text-primary">
              Nhóm học vượt ({studyGroups.length})
            </h2>
            <CourseStudyGroupsSection
              courseId={course.id}
              studyGroups={studyGroups}
              isAuthenticated={Boolean(user)}
            />
          </section>
        </div>
      </div>
    </PageTransition>
  );
}
