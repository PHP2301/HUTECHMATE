import Link from "next/link";
import { ArrowUpRight, Calendar, ChevronDown, Sparkles, Users } from "lucide-react";
import type { ProjectGroupListItem } from "@/types/domain";
import { formatDateVi } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { SkillTag } from "./skill-tag";
import { StatusPill } from "./status-pill";

export interface ProjectGroupCardProps {
  group: ProjectGroupListItem;
  href?: string;
  className?: string;
  compact?: boolean;
}

export function ProjectGroupCard({ group, href, className, compact = false }: ProjectGroupCardProps) {
  const detailHref = href ?? `/projects/${group.id}`;
  const visible = group.skills.slice(0, compact ? 2 : 4);
  const score = group.matchScore;

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 wrap-anywhere shadow-xs transition-colors hover:border-border-strong sm:p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-text-secondary">
        <span>
          {group.projectType === "graduation" ? "CMP497 · Tốt nghiệp" : "CMP436 · Chuyên ngành"}
        </span>
        <StatusPill status={group.operationalStatus} />
      </div>
      <div>
        <h3 className="text-lg leading-snug font-bold tracking-tight">
          <Link href={detailHref} className="line-clamp-2 rounded hover:text-primary">
            {group.title}
          </Link>
        </h3>
        {!compact && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-text-secondary">
            {group.summary}
          </p>
        )}
        {group.recruitingRoles.length > 0 && group.operationalStatus === "recruiting" && (
          <p className="mt-2 line-clamp-2 text-sm font-medium">
            Cần {group.recruitingRoles.join(" · ")}
          </p>
        )}
      </div>
      {visible.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {visible.map((s) => (
            <SkillTag
              key={s.skillId}
              name={s.name}
              level={s.requirementLevel}
              matched={group.matchedSkills.includes(s.name)}
            />
          ))}
          {visible.length < group.skills.length && (
            <span className="text-xs text-text-secondary">+{group.skills.length - visible.length}</span>
          )}
        </div>
      )}
      {score !== null && (
        <details className="group rounded-xl bg-surface-subtle text-xs">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 font-semibold text-primary-hover">
            <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
            {score}% phù hợp
            <span aria-hidden className="h-1.5 flex-1 rounded-full bg-border-strong">
              <span className="block h-full rounded-full bg-primary" style={{ width: score + "%" }} />
            </span>
            <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-1 px-3 pb-3 leading-relaxed">
            <p>
              <b>Đã có</b> · {group.matchedSkills.join(", ") || "Chưa có kỹ năng trùng khớp"}
            </p>
            {group.missingSkills.length > 0 && (
              <p>
                <b>Còn thiếu</b> · {group.missingSkills.join(", ")}
              </p>
            )}
            <p className="text-text-secondary">
              Kỹ năng bắt buộc tính 2 điểm, kỹ năng ưu tiên tính 1 điểm. Tỉ lệ dựa trên tổng điểm kỹ năng
              của nhóm.
            </p>
            <Link href="/profile" className="inline-block py-1 font-semibold text-primary underline">
              Cập nhật kỹ năng
            </Link>
          </div>
        </details>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="space-y-1 text-xs text-text-secondary">
          <p className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {group.currentMemberCount}/{group.maxMembers} thành viên
          </p>
          {group.recruitmentDeadline && (
            <p className="flex items-center gap-1.5">
              <Calendar className="size-4" aria-hidden />
              Hạn {formatDateVi(group.recruitmentDeadline)}
            </p>
          )}
        </div>
        <Button asChild size="sm" variant="outline" className="rounded-xl text-primary">
          <Link href={detailHref}>
            Xem nhóm
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </article>
  );
}
