import * as React from "react";
import Link from "next/link";
import { Calendar, Users } from "lucide-react";
import type { StudyGroupListItem } from "@/types/domain";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatusPill } from "./status-pill";

export interface StudyGroupCardProps {
  group: StudyGroupListItem;
  href?: string;
  onJoin?: (groupId: string) => void;
  joining?: boolean;
  className?: string;
}

export function StudyGroupCard({
  group,
  href,
  onJoin,
  joining = false,
  className,
}: StudyGroupCardProps) {
  const detailHref = href ?? `/study-groups/${group.id}`;
  const targetReached =
    group.operationalStatus === "target_reached" ||
    group.memberCount >= group.targetSize;
  const isFull = group.memberCount >= group.maxSize;
  const canJoin =
    !group.isJoined &&
    !isFull &&
    group.moderationStatus === "approved" &&
    (group.operationalStatus === "recruiting" ||
      group.operationalStatus === "target_reached");

  return (
    <Card className={cn("flex flex-col justify-between hover:border-border-strong", className)}>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-md bg-surface-subtle border border-border px-2 py-0.5 font-mono text-xs font-medium text-primary">
              {group.courseCode}
            </span>
            <StatusPill status={group.demandReason} />
          </div>
          <StatusPill
            status={targetReached ? "target_reached" : group.operationalStatus}
          />
        </div>

        <CardTitle className="mt-2 min-w-0 break-words">
          <Link
            href={detailHref}
            className="block rounded hover:text-primary transition-colors"
          >
            <span className="line-clamp-2">{group.title}</span>
          </Link>
        </CardTitle>
        <p className="text-xs font-medium text-text-secondary">
          {group.courseName} · {group.courseCredits} tín chỉ
        </p>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex items-center gap-1.5 text-xs text-text-secondary">
          <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{group.termName}</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-text-primary tabular-nums">
              <Users className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {group.memberCount}/{group.targetSize} thành viên mục tiêu
              </span>
            </span>
            <span className="text-text-secondary tabular-nums">Tối đa {group.maxSize}</span>
          </div>
          <Progress
            value={group.memberCount}
            max={group.targetSize}
            variant={targetReached ? "success" : "primary"}
            aria-label={`Sĩ số hiện tại ${group.memberCount} trên ${group.targetSize}`}
          />
          {targetReached && (
            <p className="text-xs font-medium text-[#15803D]">
              Đã đạt sĩ số đề xuất
            </p>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-3">
        <Button asChild variant="outline" size="sm" className="flex-1">
          <Link href={detailHref}>Xem nhóm</Link>
        </Button>

        {group.isJoined ? (
          <Badge variant="success">Đã tham gia</Badge>
        ) : onJoin && canJoin ? (
          <Button
            type="button"
            size="sm"
            loading={joining}
            onClick={() => onJoin(group.id)}
            className="flex-1"
          >
            Tham gia
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}
