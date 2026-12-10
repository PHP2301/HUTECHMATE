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
        "flex flex-col justify-between gap-4 rounded-xl border border-[#F3DCE6] bg-[#FFFFFF] p-4 transition-colors hover:border-[#E5C7D5] hover:bg-[#FDF2F8]/40 sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-[#FDF2F8] border border-[#F3DCE6] px-2 py-0.5 font-mono text-xs font-medium text-[#BE185D]">
            {course.code}
          </span>
          <span className="text-xs font-medium text-[#6B5B65] tabular-nums">
            {course.credits} tín chỉ
          </span>
          {course.recommendedSemester !== null && (
            <span className="text-xs text-[#6B5B65] tabular-nums">
              · HK gợi ý {course.recommendedSemester}
            </span>
          )}
          {course.isDemo && <Badge variant="warning">Dữ liệu mẫu</Badge>}
        </div>

        <Link
          href={detailHref}
          title={course.name}
          className="block break-words rounded text-[15px] font-semibold leading-snug text-[#1F1219] hover:text-[#BE185D] transition-colors"
        >
          <span className="line-clamp-2">{course.name}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B5B65]">
          {isProjectCourse ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#9D174D]">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Học phần đồ án — tìm đồng đội tại phân hệ Đồ án
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#6B5B65]" strokeWidth={1.75} aria-hidden="true" />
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
