"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, FolderKanban, Inbox, Megaphone } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectGroupCard } from "@/components/shared/project-group-card";
import { StatusPill } from "@/components/shared/status-pill";
import { StudyGroupCard } from "@/components/shared/study-group-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { withdrawJoinRequestAction } from "@/features/project-groups/actions";
import type {
  JoinRequestItem,
  ProjectGroupListItem,
  RecruitmentPostItem,
  StudyGroupListItem,
} from "@/types/domain";
import { formatRelativeTimeVi } from "@/lib/utils/format";

export interface MyGroupsViewProps {
  studyGroups: StudyGroupListItem[];
  projectGroups: ProjectGroupListItem[];
  incomingRequests: JoinRequestItem[];
  outgoingRequests: JoinRequestItem[];
  recruitmentPosts: RecruitmentPostItem[];
}

export function MyGroupsView({
  studyGroups,
  projectGroups,
  incomingRequests,
  outgoingRequests,
  recruitmentPosts,
}: MyGroupsViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [withdrawingId, setWithdrawingId] = React.useState<string | null>(null);

  const handleWithdraw = async (requestId: string) => {
    setWithdrawingId(requestId);
    try {
      const res = await withdrawJoinRequestAction({ requestId });
      if (!res.ok) {
        toast({
          title: "Không thể rút yêu cầu",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({ title: "Đã rút yêu cầu tham gia", variant: "default" });
      router.refresh();
    } finally {
      setWithdrawingId(null);
    }
  };

  return (
    <Tabs defaultValue="projects" className="space-y-6">
      <TabsList>
        <TabsTrigger value="projects">
          <FolderKanban className="h-4 w-4" aria-hidden="true" />
          <span>Nhóm đồ án ({projectGroups.length})</span>
        </TabsTrigger>
        <TabsTrigger value="study">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Nhóm học vượt ({studyGroups.length})</span>
        </TabsTrigger>
        <TabsTrigger value="requests">
          <Inbox className="h-4 w-4" aria-hidden="true" />
          <span>
            Yêu cầu ({incomingRequests.length + outgoingRequests.length})
          </span>
        </TabsTrigger>
        <TabsTrigger value="posts">
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          <span>Tin đã đăng ({recruitmentPosts.length})</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="projects">
        {projectGroups.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Bạn chưa tham gia nhóm đồ án nào"
            description="Tìm nhóm đồ án phù hợp với kỹ năng của bạn hoặc khởi tạo một nhóm mới."
            actionLabel="Khám phá nhóm đồ án"
            actionHref="/projects"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projectGroups.map((group) => (
              <div key={group.id} className="space-y-2">
                <div className="flex items-center justify-between px-1 text-xs">
                  <span className="text-text-secondary">Trạng thái duyệt:</span>
                  <StatusPill status={group.moderationStatus} />
                </div>
                <ProjectGroupCard group={group} />
              </div>
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="study">
        {studyGroups.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Bạn chưa tham gia nhóm học vượt nào"
            description="Xem danh mục học phần để tham gia hoặc mở nhóm tập hợp nhu cầu học vượt."
            actionLabel="Xem danh mục học phần"
            actionHref="/courses"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {studyGroups.map((group) => (
              <div key={group.id} className="space-y-2">
                <div className="flex items-center justify-between px-1 text-xs">
                  <span className="text-text-secondary">Trạng thái duyệt:</span>
                  <StatusPill status={group.moderationStatus} />
                </div>
                <StudyGroupCard group={group} />
              </div>
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="requests" className="space-y-6">
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-text-primary">
            Yêu cầu chờ bạn duyệt ({incomingRequests.length})
          </h2>
          {incomingRequests.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Không có yêu cầu tham gia nào đang chờ bạn xử lý.
            </p>
          ) : (
            <div className="space-y-2.5">
              {incomingRequests.map((req) => (
                <Card key={req.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-text-primary">
                        {req.applicantName} muốn vào nhóm &quot;{req.projectGroupTitle}&quot;
                      </p>
                      <p className="text-xs text-text-secondary">
                        Vai trò: {req.desiredRole} · {formatRelativeTimeVi(req.createdAt)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="primary">
                      <Link href={`/projects/${req.projectGroupId}`}>Xem & duyệt</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-text-primary">
            Yêu cầu bạn đã gửi ({outgoingRequests.length})
          </h2>
          {outgoingRequests.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Bạn chưa gửi yêu cầu tham gia nhóm đồ án nào.
            </p>
          ) : (
            <div className="space-y-2.5">
              {outgoingRequests.map((req) => (
                <Card key={req.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/projects/${req.projectGroupId}`}
                          className="text-sm font-semibold text-text-primary hover:text-primary"
                        >
                          {req.projectGroupTitle}
                        </Link>
                        <StatusPill status={req.status} />
                      </div>
                      <p className="text-xs text-text-secondary">
                        Vai trò: {req.desiredRole} · {formatRelativeTimeVi(req.createdAt)}
                      </p>
                    </div>
                    {req.status === "pending" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={withdrawingId === req.id}
                        onClick={() => handleWithdraw(req.id)}
                      >
                        Rút yêu cầu
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </TabsContent>

      <TabsContent value="posts">
        {recruitmentPosts.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Bạn chưa đăng tin tìm đồng đội nào"
            description="Đăng tin trên bảng tin để giới thiệu kỹ năng hoặc tìm thành viên cho nhóm."
            actionLabel="Tới bảng tin"
            actionHref="/recruitment"
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {recruitmentPosts.map((post) => (
              <Card key={post.id}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">
                      {post.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <StatusPill status={post.moderationStatus} />
                      {!post.isOpen && <StatusPill status="closed" />}
                    </div>
                  </div>
                  <p className="line-clamp-2 text-xs text-text-secondary">
                    {post.content}
                  </p>
                  {post.rejectionReason && (
                    <p className="text-xs text-[#DC2626]">
                      Lý do từ chối: {post.rejectionReason}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
