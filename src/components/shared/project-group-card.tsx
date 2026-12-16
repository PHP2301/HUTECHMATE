import * as React from "react";
import Link from "next/link";
import { Calendar, Users } from "lucide-react";
import type { ProjectGroupListItem } from "@/types/domain";
import { formatDateVi } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { SkillTag } from "./skill-tag";
import { StatusPill } from "./status-pill";

export interface ProjectGroupCardProps {
  group: ProjectGroupListItem;
  href?: string;
  className?: string;
  compact?: boolean;
}

export function ProjectGroupCard({
  group,
  href,
  className,
  compact = false,
}: ProjectGroupCardProps) {
  const detailHref = href ?? `/projects/${group.id}`;
  const visibleSkills = group.skills.slice(0, compact ? 2 : 4);
  const remainingSkillCount = Math.max(0, group.skills.length - visibleSkills.length);
  const matchedSet = new Set(group.matchedSkills);

  return (
    <Card className={cn("flex flex-col justify-between hover:border-border-strong", className)}>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusPill status={group.projectType} />
          {group.matchScore !== null ? (
            <Badge variant="primary" className="tabular-nums">
              Phù hợp {group.matchScore}%
            </Badge>
          ) : (
            <Badge variant="secondary">Chưa đủ dữ liệu</Badge>
          )}
        </div>

        <CardTitle className="mt-2 min-w-0 break-words">
          <Link
            href={detailHref}
            className="block rounded hover:text-primary transition-colors"
          >
            <span className="line-clamp-2">{group.title}</span>
          </Link>
        </CardTitle>
        {!compact && (
          <p className="text-xs text-text-secondary">
            {group.majorName} · {group.termName}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {!compact && (
          <p className="line-clamp-2 text-sm leading-relaxed text-text-secondary">
            {group.summary}
          </p>
        )}

        {visibleSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleSkills.map((skill) => (
              <SkillTag
                key={skill.skillId}
                name={skill.name}
                level={skill.requirementLevel}
                matched={matchedSet.has(skill.name)}
              />
            ))}
            {remainingSkillCount > 0 && (
              <span className="text-xs font-medium text-text-secondary">
                +{remainingSkillCount}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1.5 font-medium text-text-primary tabular-nums">
            <Users className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {group.currentMemberCount}/{group.maxMembers} thành viên
            </span>
          </span>
          {group.recruitmentDeadline && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Hạn: {formatDateVi(group.recruitmentDeadline)}</span>
            </span>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-3">
        <StatusPill status={group.operationalStatus} />
        <Button asChild variant="outline" size="sm">
          <Link href={detailHref}>Xem nhóm</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
