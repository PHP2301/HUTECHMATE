import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import type { CourseListItem } from "@/types/domain";
import type { Locale } from "@/lib/preferences/constants";
import { getMessages } from "@/lib/preferences/dictionary";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CourseRowCardProps {
  course: CourseListItem;
  viewHref?: string;
  createHref?: string;
  className?: string;
  subtleCreate?: boolean;
  locale?: Locale;
}

export function CourseRowCard({
  course,
  viewHref,
  createHref,
  className,
  subtleCreate = false,
  locale = "vi",
}: CourseRowCardProps) {
  const t = getMessages(locale);
  const detailHref = viewHref ?? `/courses/${course.id}`;
  const isProjectCourse = course.linkedProjectType !== null;
  const resolvedCreateHref = isProjectCourse
    ? `/projects/new?type=${course.linkedProjectType}`
    : (createHref ?? `/study-groups/new?courseId=${course.id}`);

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-subtle/40 sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-xs font-medium text-primary">
            {course.code}
          </span>
          <span className="text-xs font-medium text-text-secondary tabular-nums">
            {t.cards.creditsLabel(course.credits)}
          </span>
          {course.recommendedSemester !== null && (
            <span className="text-xs text-text-secondary tabular-nums">
              {t.cards.semesterLabel(course.recommendedSemester)}
            </span>
          )}
          {course.isDemo && <Badge variant="warning">{t.cards.demoBadge}</Badge>}
        </div>

        <Link
          href={detailHref}
          title={course.name}
          className="block break-words rounded text-[15px] font-semibold leading-snug text-text-primary transition-colors hover:text-primary"
        >
          <span className="line-clamp-2">{course.name}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
          {isProjectCourse ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-primary-hover">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{t.cards.projectCourseNote}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Users className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.75} aria-hidden="true" />
              <span>{t.cards.recruitingCount(course.activeStudyGroupCount)}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={detailHref}>{t.cards.viewGroups}</Link>
        </Button>
        {(course.allowStudyGroup || isProjectCourse) && (
          <Button
            asChild
            size="sm"
            variant={subtleCreate ? "ghost" : "primary"}
            className={subtleCreate ? "text-primary hover:bg-surface-subtle hover:text-primary-hover" : undefined}
          >
            <Link href={resolvedCreateHref}>
              <span>{isProjectCourse ? t.cards.findProjectGroup : t.cards.createGroup}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
