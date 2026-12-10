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
}

export function ProjectGroupCard({
  group,
  href,
  className,
}: ProjectGroupCardProps) {
  const detailHref = href ?? `/projects/${group.id}`;
  const visibleSkills = group.skills.slice(0, 4);
  const remainingSkillCount = Math.max(0, group.skills.length - visibleSkills.length);
  const matchedSet = new Set(group.matchedSkills);

  return (
    <Card className={cn("flex flex-col justify-between hover:border-[#E5C7D5]", className)}>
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
            className="block rounded hover:text-[#BE185D] transition-colors"
          >
            <span className="line-clamp-2">{group.title}</span>
          </Link>
        </CardTitle>
        <p className="text-xs text-[#6B5B65]">
          {group.majorName} · {group.termName}
        </p>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="line-clamp-2 text-sm leading-relaxed text-[#6B5B65]">
          {group.summary}
        </p>

        {group.matchScore !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FCE7F3]">
            <div
              className="h-full rounded-full bg-[#BE185D] motion-safe:grow-bar"
              style={{ width: `${Math.min(100, Math.max(0, group.matchScore))}%` }}
            />
          </div>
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
              <span className="text-xs font-medium text-[#6B5B65]">
                +{remainingSkillCount}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#6B5B65]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1F1219] tabular-nums">
            <Users className="h-3.5 w-3.5 text-[#6B5B65]" strokeWidth={1.75} aria-hidden="true" />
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
