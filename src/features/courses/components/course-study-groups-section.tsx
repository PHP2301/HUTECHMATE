"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StudyGroupCard } from "@/components/shared/study-group-card";
import { useToast } from "@/components/ui/toast";
import { joinStudyGroupAction } from "@/features/study-groups/actions";
import type { StudyGroupListItem } from "@/types/domain";

export interface CourseStudyGroupsSectionProps {
  courseId: string;
  allowStudyGroup: boolean;
  linkedProjectType: "specialized" | "graduation" | null;
  studyGroups: StudyGroupListItem[];
  isAuthenticated: boolean;
}

export function CourseStudyGroupsSection({
  courseId,
  allowStudyGroup,
  linkedProjectType,
  studyGroups,
  isAuthenticated,
}: CourseStudyGroupsSectionProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [joiningId, setJoiningId] = React.useState<string | null>(null);

  const handleJoin = async (groupId: string) => {
    if (!isAuthenticated) {
      router.push(`/login?next=/courses/${courseId}`);
      return;
    }
    setJoiningId(groupId);
    try {
      const res = await joinStudyGroupAction({
        groupId,
        demandReason: "accelerate",
      });
      if (!res.ok) {
        toast({
          title: "Không thể tham gia nhóm",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã tham gia nhóm học vượt",
        description:
          res.data.operationalStatus === "target_reached"
            ? "Nhóm đã đạt sĩ số đề xuất."
            : "Bạn đã tham gia nhóm thành công.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setJoiningId(null);
    }
  };

  if (studyGroups.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Chưa có nhóm học vượt nào được duyệt cho học phần này"
        description={
          linkedProjectType
            ? "Học phần này thuộc phân hệ Đồ án. Hãy tìm hoặc tạo nhóm tại mục Đồ án."
            : allowStudyGroup
              ? "Bạn có thể là người đầu tiên mở nhóm tập hợp nhu cầu cho học phần này."
              : "Học phần này hiện không mở nhóm học vượt."
        }
        actionLabel={
          linkedProjectType
            ? "Tìm nhóm đồ án"
            : allowStudyGroup
              ? "Tạo nhóm học vượt"
              : undefined
        }
        actionHref={
          linkedProjectType
            ? `/projects/new?type=${linkedProjectType}`
            : allowStudyGroup
              ? `/study-groups/new?courseId=${courseId}`
              : undefined
        }
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {studyGroups.map((group) => (
        <StudyGroupCard
          key={group.id}
          group={group}
          onJoin={handleJoin}
          joining={joiningId === group.id}
        />
      ))}
    </div>
  );
}
