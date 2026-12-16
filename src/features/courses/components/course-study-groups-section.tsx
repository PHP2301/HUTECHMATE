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
  studyGroups: StudyGroupListItem[];
  isAuthenticated: boolean;
}

export function CourseStudyGroupsSection({
  courseId,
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
        title="Chưa có nhóm học vượt"
      />
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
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
