import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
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

export default async function CourseDetailPage({
  params,
}: CourseDetailPageProps) {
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
        <PageHeader
          title={`${course.code} — ${course.name}`}
          description={`Số tín chỉ: ${course.credits} · CTĐT: ${course.curriculumVersion}${
            course.recommendedSemester !== null
              ? ` · Học kỳ gợi ý: ${course.recommendedSemester}`
              : ""
          }`}
          breadcrumbs={[
            { label: "Trang chủ", href: "/dashboard" },
            { label: "Học phần", href: "/courses" },
            { label: course.code },
          ]}
          actions={
            isProjectCourse ? (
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
            ) : undefined
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary" className="font-mono">
            {course.code}
          </Badge>
          <Badge variant="outline">{course.credits} tín chỉ</Badge>
          {course.isDemo && <Badge variant="warning">Dữ liệu mẫu</Badge>}
          {!course.allowStudyGroup && !isProjectCourse && (
            <Badge variant="secondary">Tạm tắt mở nhóm học vượt</Badge>
          )}
        </div>

        {(isProjectCourse || !course.allowStudyGroup) && (
          <Card className="border-[#FDE68A] bg-[#FFFBEB]">
            <CardContent className="flex flex-col gap-3 p-4 text-sm text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isProjectCourse
                    ? `Học phần ${course.code} là học phần đồ án. Sinh viên tìm đồng đội và đăng ký nhóm tại phân hệ Đồ án thay vì nhóm học vượt.`
                    : `Quản trị viên hiện tắt tính năng tạo nhóm học vượt cho học phần ${course.code}.`}
                </span>
              </div>
              {isProjectCourse && (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/projects?type=${course.linkedProjectType}`}>
                    Xem các nhóm đồ án
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            Nhóm học vượt đã duyệt ({studyGroups.length})
          </h2>
          <CourseStudyGroupsSection
            courseId={course.id}
            allowStudyGroup={course.allowStudyGroup}
            linkedProjectType={course.linkedProjectType}
            studyGroups={studyGroups}
            isAuthenticated={Boolean(user)}
          />
        </section>
      </div>
    </PageTransition>
  );
}
