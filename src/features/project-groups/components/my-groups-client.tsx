"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  Clock,
  FolderKanban,
  Megaphone,
  Undo2,
  X,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusPill } from "@/components/shared/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  acceptJoinRequestAction,
  rejectJoinRequestAction,
  withdrawJoinRequestAction,
} from "@/features/project-groups/actions";
import { closeRecruitmentPostAction } from "@/features/recruitment/actions";
import { formatDateVi, formatRelativeTimeVi } from "@/lib/utils/format";
import type {
  JoinRequestItem,
  ProjectGroupListItem,
  RecruitmentPostItem,
  StudyGroupListItem,
} from "@/types/domain";

export interface MyGroupsClientProps {
  currentUserId: string;
  studyGroups: StudyGroupListItem[];
  projectGroups: ProjectGroupListItem[];
  incomingRequests: JoinRequestItem[];
  outgoingRequests: JoinRequestItem[];
  recruitmentPosts: RecruitmentPostItem[];
}

export function MyGroupsClient({
  currentUserId,
  studyGroups,
  projectGroups,
  incomingRequests,
  outgoingRequests,
  recruitmentPosts,
}: MyGroupsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const pendingOutgoingCount = outgoingRequests.filter(
    (r) => r.status === "pending",
  ).length;
  const totalRequestsCount = incomingRequests.length + outgoingRequests.length;

  const handleWithdraw = async (requestId: string) => {
    setBusyKey(`withdraw-${requestId}`);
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
      setBusyKey(null);
    }
  };

  const handleAcceptIncoming = async (requestId: string) => {
    setBusyKey(`accept-${requestId}`);
    try {
      const res = await acceptJoinRequestAction({ requestId });
      if (!res.ok) {
        toast({
          title: "Không thể chấp nhận",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: "Đã chấp nhận thành viên mới",
        description: "Thành viên đã được thêm vào nhóm và phòng chat nhóm.",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectIncoming = async (requestId: string) => {
    setBusyKey(`reject-${requestId}`);
    try {
      const res = await rejectJoinRequestAction({ requestId, note: "" });
      if (!res.ok) {
        toast({
          title: "Không thể từ chối",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({ title: "Đã từ chối yêu cầu tham gia", variant: "default" });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleClosePost = async (postId: string) => {
    setBusyKey(`close-post-${postId}`);
    try {
      const res = await closeRecruitmentPostAction({ postId });
      if (!res.ok) {
        toast({
          title: "Không thể đóng bài đăng",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({ title: "Đã đóng bài đăng", variant: "default" });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Tabs defaultValue="projects" className="space-y-6">
      <TabsList>
        <TabsTrigger value="projects">
          Nhóm đồ án ({projectGroups.length})
        </TabsTrigger>
        <TabsTrigger value="study">
          Nhóm học vượt ({studyGroups.length})
        </TabsTrigger>
        <TabsTrigger value="requests">
          Yêu cầu ({pendingOutgoingCount + incomingRequests.length} chờ)
        </TabsTrigger>
        <TabsTrigger value="posts">
          Bài đăng ({recruitmentPosts.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="projects" className="space-y-4">
        {projectGroups.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Bạn chưa tham gia hoặc tạo nhóm đồ án nào"
            description="Tìm nhóm đồ án phù hợp kỹ năng hoặc tự khởi tạo nhóm mới."
            action={
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/projects">Tìm nhóm đồ án</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/projects/new">Tạo nhóm đồ án</Link>
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projectGroups.map((group) => {
              const isLeader = group.leaderId === currentUserId;
              return (
                <Card key={group.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusPill status={group.projectType} />
                      <div className="flex items-center gap-1.5">
                        <Badge variant={isLeader ? "primary" : "secondary"}>
                          {isLeader ? "Trưởng nhóm" : "Thành viên"}
                        </Badge>
                        {group.moderationStatus !== "approved" && (
                          <StatusPill status={group.moderationStatus} />
                        )}
                      </div>
                    </div>
                    <CardTitle className="mt-2 line-clamp-2">
                      <Link
                        href={`/projects/${group.id}`}
                        className="hover:text-[#2563EB]"
                      >
                        {group.title}
                      </Link>
                    </CardTitle>
                    <p className="text-xs text-[#64748B]">
                      {group.majorName} · {group.termName}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="line-clamp-2 text-sm text-[#64748B]">
                      {group.summary}
                    </p>
                    <p className="text-xs font-medium text-[#0F172A]">
                      {group.currentMemberCount}/{group.maxMembers} thành viên
                    </p>
                    {group.moderationStatus === "rejected" &&
                      group.rejectionReason && (
                        <p className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs text-[#991B1B]">
                          Lý do từ chối: {group.rejectionReason}
                        </p>
                      )}
                  </CardContent>
                  <CardFooter className="pt-3">
                    <StatusPill status={group.operationalStatus} />
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/projects/${group.id}`}>Quản lý / Xem</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="study" className="space-y-4">
        {studyGroups.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Bạn chưa tham gia nhóm học vượt nào"
            description="Tra cứu học phần trong danh mục để tham gia hoặc khởi tạo nhóm tập hợp nhu cầu học vượt."
            action={
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/courses?tab=groups">Xem nhóm học vượt</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {studyGroups.map((group) => {
              const targetReached =
                group.operationalStatus === "target_reached" ||
                group.memberCount >= group.targetSize;
              const isCreator = group.creatorId === currentUserId;

              return (
                <Card key={group.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="primary" className="font-mono">
                          {group.courseCode}
                        </Badge>
                        {isCreator && <Badge variant="outline">Người tạo</Badge>}
                      </div>
                      {group.moderationStatus !== "approved" ? (
                        <StatusPill status={group.moderationStatus} />
                      ) : (
                        <StatusPill
                          status={
                            targetReached
                              ? "target_reached"
                              : group.operationalStatus
                          }
                        />
                      )}
                    </div>
                    <CardTitle className="mt-2 line-clamp-2">
                      <Link
                        href={`/study-groups/${group.id}`}
                        className="hover:text-[#2563EB]"
                      >
                        {group.title}
                      </Link>
                    </CardTitle>
                    <p className="text-xs text-[#64748B]">
                      {group.courseName} · {group.termName}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">
                        {group.memberCount}/{group.targetSize} mục tiêu
                      </span>
                      <span className="text-[#64748B]">
                        Tối đa {group.maxSize}
                      </span>
                    </div>
                    <Progress
                      value={group.memberCount}
                      max={group.targetSize}
                      variant={targetReached ? "success" : "primary"}
                    />
                    {targetReached && (
                      <p className="text-xs font-medium text-[#15803D]">
                        Đã đạt sĩ số đề xuất
                      </p>
                    )}
                    {group.moderationStatus === "rejected" &&
                      group.rejectionReason && (
                        <p className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs text-[#991B1B]">
                          Lý do từ chối: {group.rejectionReason}
                        </p>
                      )}
                  </CardContent>
                  <CardFooter className="pt-3">
                    <StatusPill status={group.demandReason} />
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/study-groups/${group.id}`}>Chi tiết</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="requests" className="space-y-6">
        {totalRequestsCount === 0 ? (
          <EmptyState
            icon={Clock}
            title="Chưa có yêu cầu tham gia nào"
            description="Các yêu cầu bạn gửi tới nhóm đồ án hoặc yêu cầu cần bạn xét duyệt (nếu là trưởng nhóm) sẽ xuất hiện tại đây."
            actionLabel="Khám phá nhóm đồ án"
            actionHref="/projects"
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  Yêu cầu tôi đã gửi ({outgoingRequests.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {outgoingRequests.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    Bạn chưa gửi yêu cầu tham gia nhóm đồ án nào.
                  </p>
                ) : (
                  outgoingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/projects/${req.projectGroupId}`}
                            className="text-sm font-semibold text-[#0F172A] hover:text-[#2563EB]"
                          >
                            {req.projectGroupTitle || "Nhóm đồ án"}
                          </Link>
                          <p className="text-xs text-[#64748B]">
                            Vai trò: {req.desiredRole} ·{" "}
                            {formatDateVi(req.createdAt)}
                          </p>
                        </div>
                        <StatusPill status={req.status} />
                      </div>
                      <p className="text-xs text-[#475569]">{req.message}</p>
                      {req.status === "pending" && (
                        <div className="pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            loading={busyKey === `withdraw-${req.id}`}
                            disabled={busyKey !== null}
                            onClick={() => handleWithdraw(req.id)}
                          >
                            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Rút yêu cầu</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  Yêu cầu chờ tôi duyệt ({incomingRequests.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {incomingRequests.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    Không có ứng viên nào đang chờ xét duyệt ở các nhóm bạn làm trưởng nhóm.
                  </p>
                ) : (
                  incomingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {req.applicantName}{" "}
                            <span className="font-normal text-[#64748B]">
                              ứng tuyển {req.desiredRole}
                            </span>
                          </p>
                          <Link
                            href={`/projects/${req.projectGroupId}`}
                            className="text-xs font-medium text-[#2563EB] hover:underline"
                          >
                            {req.projectGroupTitle}
                          </Link>
                        </div>
                        <span className="text-xs text-[#64748B]">
                          {formatRelativeTimeVi(req.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569]">{req.message}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          loading={busyKey === `accept-${req.id}`}
                          disabled={busyKey !== null}
                          onClick={() => handleAcceptIncoming(req.id)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Chấp nhận</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          loading={busyKey === `reject-${req.id}`}
                          disabled={busyKey !== null}
                          onClick={() => handleRejectIncoming(req.id)}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Từ chối</span>
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </TabsContent>

      <TabsContent value="posts" className="space-y-4">
        {recruitmentPosts.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Bạn chưa đăng bài tìm đồng đội nào"
            description="Đăng tin tìm nhóm hoặc tuyển thành viên để tiếp cận sinh viên phù hợp."
            actionLabel="Đi tới Bảng tin tuyển thành viên"
            actionHref="/recruitment"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {recruitmentPosts.map((post) => (
              <Card key={post.id} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={post.postType} />
                      <StatusPill status={post.moderationStatus} />
                    </div>
                    <StatusPill
                      status={post.isOpen ? "recruiting" : "closed"}
                      label={post.isOpen ? "Đang mở" : "Đã đóng"}
                    />
                  </div>
                  <CardTitle className="mt-2">{post.title}</CardTitle>
                  <p className="text-xs text-[#64748B]">
                    {formatRelativeTimeVi(post.createdAt)}
                  </p>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="line-clamp-3 text-sm text-[#475569]">
                    {post.content}
                  </p>
                  {post.moderationStatus === "rejected" &&
                    post.rejectionReason && (
                      <p className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs text-[#991B1B]">
                        Lý do từ chối: {post.rejectionReason}
                      </p>
                    )}
                </CardContent>
                <CardFooter className="pt-3">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/recruitment">Xem bảng tin</Link>
                  </Button>
                  {post.isOpen && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={busyKey === `close-post-${post.id}`}
                      disabled={busyKey !== null}
                      onClick={() => handleClosePost(post.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Đóng bài</span>
                    </Button>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
