import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import type { CourseListItem } from "@/types/domain";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CourseRowCardProps {
  course: CourseListItem;
  viewHref?: string;
  createHref?: string;
  className?: string;
}

export function CourseRowCard({
  course,
  viewHref,
  createHref,
  className,
}: CourseRowCardProps) {
  const detailHref = viewHref ?? `/courses/${course.id}`;
  const isProjectCourse = course.linkedProjectType !== null;
  const resolvedCreateHref = isProjectCourse
    ? `/projects/new?type=${course.linkedProjectType}`
    : (createHref ?? `/study-groups/new?courseId=${course.id}`);

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 transition-colors hover:border-[#CBD5E1] sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary" className="font-mono">
            {course.code}
          </Badge>
          <span className="text-xs font-medium text-[#64748B]">
            {course.credits} tín chỉ
          </span>
          {course.recommendedSemester !== null && (
            <span className="text-xs text-[#64748B]">
              · HK gợi ý {course.recommendedSemester}
            </span>
          )}
          {course.isDemo && <Badge variant="warning">Dữ liệu mẫu</Badge>}
        </div>

        <Link
          href={detailHref}
          title={course.name}
          className="block break-words rounded text-base font-semibold leading-snug text-[#0F172A] hover:text-[#2563EB] transition-colors"
        >
          <span className="line-clamp-2">{course.name}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
          {isProjectCourse ? (
            <span className="inline-flex items-center gap-1.5 text-[#1D4ED8]">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Học phần đồ án — tìm đồng đội tại phân hệ Đồ án
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {course.activeStudyGroupCount > 0
                  ? `${course.activeStudyGroupCount} nhóm đang tuyển`
                  : "Chưa có nhóm đang tuyển"}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={detailHref}>Xem nhóm</Link>
        </Button>
        {(course.allowStudyGroup || isProjectCourse) && (
          <Button asChild size="sm">
            <Link href={resolvedCreateHref}>
              <span>{isProjectCourse ? "Tìm nhóm đồ án" : "Tạo nhóm"}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
