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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  acceptJoinRequestAction,
  rejectJoinRequestAction,
  withdrawJoinRequestAction,
} from "@/features/project-groups/actions";
import { closeRecruitmentPostAction } from "@/features/recruitment/actions";
import { formatDateVi } from "@/lib/utils/format";
import type {
  JoinRequestItem,
  ProjectGroupListItem,
  RecruitmentPostItem,
  StudyGroupListItem,
} from "@/types/domain";

export interface MyGroupsClientProps {
  currentUserId: string;
  projectGroups: ProjectGroupListItem[];
  studyGroups: StudyGroupListItem[];
  incomingRequests: JoinRequestItem[];
  outgoingRequests: JoinRequestItem[];
  recruitmentPosts: RecruitmentPostItem[];
}

export function MyGroupsClient({
  currentUserId,
  projectGroups,
  studyGroups,
  incomingRequests,
  outgoingRequests,
  recruitmentPosts,
}: MyGroupsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const pendingOutgoing = outgoingRequests.filter(
    (r) => r.status === "pending",
  );
  const totalPendingRequests = incomingRequests.length + pendingOutgoing.length;

  const handleWithdraw = async (requestId: string) => {
    setBusyId(requestId);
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
      toast({
        title: "Đã rút yêu cầu tham gia",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptIncoming = async (requestId: string) => {
    setBusyId(requestId);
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
        title: "Đã chấp nhận thành viên vào nhóm",
        variant: "success",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectIncoming = async (requestId: string) => {
    setBusyId(requestId);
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
      toast({
        title: "Đã từ chối yêu cầu tham gia",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleClosePost = async (postId: string) => {
    setBusyId(postId);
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
      toast({
        title: "Đã đóng bài đăng tuyển thành viên",
        variant: "default",
      });
      router.refresh();
    } finally {
      setBusyId(null);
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
          Yêu cầu ({totalPendingRequests})
        </TabsTrigger>
        <TabsTrigger value="posts">
          Bài đăng của tôi ({recruitmentPosts.length})
        </TabsTrigger>
      </TabsList>

      {/* Tab 1: Project Groups */}
      <TabsContent value="projects" className="space-y-4">
        {projectGroups.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Bạn chưa tham gia hoặc khởi tạo nhóm đồ án nào"
            description="Tìm nhóm đồ án phù hợp kỹ năng hoặc tạo nhóm mới cho Đồ án chuyên ngành / Đồ án tốt nghiệp."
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
          <div className="grid gap-4 md:grid-cols-2">
            {projectGroups.map((group) => {
              const isLeader = group.leaderId === currentUserId;
              return (
                <Card key={group.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill status={group.projectType} />
                        <Badge variant={isLeader ? "primary" : "outline"}>
                          {isLeader ? "Trưởng nhóm" : "Thành viên"}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {group.moderationStatus !== "approved" && (
                          <StatusPill status={group.moderationStatus} />
                        )}
                        <StatusPill status={group.operationalStatus} />
                      </div>
                    </div>
                    <CardTitle className="mt-2">
                      <Link
                        href={`/projects/${group.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {group.title}
                      </Link>
                    </CardTitle>
                    <CardDescription>
                      {group.majorName} · {group.termName}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2 text-sm text-text-secondary">
                    <p className="line-clamp-2">{group.summary}</p>
                    <p className="text-xs font-medium text-text-primary">
                      Sĩ số: {group.currentMemberCount}/{group.maxMembers} thành viên
                    </p>
                    {group.moderationStatus === "rejected" &&
                      group.rejectionReason && (
                        <div className="rounded-lg border border-[#FCA5A5] bg-[#FFEDEA] p-2.5 text-xs text-[#991B1B]">
                          Lý do từ chối: {group.rejectionReason}
                        </div>
                      )}
                  </CardContent>

                  <CardFooter className="border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/projects/${group.id}`}>Quản lý &amp; Chi tiết</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link href="/messages">Tin nhắn</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      {/* Tab 2: Study Groups */}
      <TabsContent value="study" className="space-y-4">
        {studyGroups.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Bạn chưa tham gia nhóm học vượt nào"
            description="Tra cứu danh mục học phần và tham gia hoặc tạo nhóm tập hợp nhu cầu học vượt / học lại / cải thiện."
            action={
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/courses?tab=groups">Xem nhóm đang mở</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/study-groups/new">Tạo nhóm học vượt</Link>
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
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
                        <StatusPill status={group.demandReason} />
                        {isCreator && (
                          <Badge variant="outline">Người khởi tạo</Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {group.moderationStatus !== "approved" && (
                          <StatusPill status={group.moderationStatus} />
                        )}
                        <StatusPill
                          status={
                            targetReached
                              ? "target_reached"
                              : group.operationalStatus
                          }
                        />
                      </div>
                    </div>
                    <CardTitle className="mt-2">
                      <Link
                        href={`/study-groups/${group.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {group.title}
                      </Link>
                    </CardTitle>
                    <CardDescription>
                      {group.courseName} · {group.termName}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-text-primary">
                          {group.memberCount}/{group.targetSize} thành viên mục tiêu
                        </span>
                        <span className="text-text-secondary">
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
                    </div>

                    {group.moderationStatus === "rejected" &&
                      group.rejectionReason && (
                        <div className="rounded-lg border border-[#FCA5A5] bg-[#FFEDEA] p-2.5 text-xs text-[#991B1B]">
                          Lý do từ chối: {group.rejectionReason}
                        </div>
                      )}
                  </CardContent>

                  <CardFooter className="border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/study-groups/${group.id}`}>Xem chi tiết</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      {/* Tab 3: Join Requests (Incoming & Outgoing) */}
      <TabsContent value="requests" className="space-y-6">
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-text-primary">
            Yêu cầu chờ bạn xét duyệt ({incomingRequests.length})
          </h2>
          {incomingRequests.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-sm text-text-secondary">
                Không có ứng viên nào đang chờ bạn xét duyệt cho các nhóm bạn làm trưởng nhóm.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {incomingRequests.map((req) => (
                <Card key={req.id}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-text-primary">
                          {req.applicantName}
                        </span>
                        <Badge variant="primary">{req.desiredRole}</Badge>
                        <span className="text-xs text-text-secondary">
                          →{" "}
                          <Link
                            href={`/projects/${req.projectGroupId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {req.projectGroupTitle}
                          </Link>
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary">{req.message}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={busyId === req.id}
                        onClick={() => handleAcceptIncoming(req.id)}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Chấp nhận</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={busyId === req.id}
                        onClick={() => handleRejectIncoming(req.id)}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>Từ chối</span>
                      </Button>
                    </div>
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
            <EmptyState
              icon={Clock}
              title="Bạn chưa gửi yêu cầu tham gia nhóm nào"
              description="Khám phá các nhóm đồ án đang tuyển thành viên để gửi đơn ứng tuyển."
              actionLabel="Tìm nhóm đồ án"
              actionHref="/projects"
            />
          ) : (
            <div className="space-y-3">
              {outgoingRequests.map((req) => (
                <Card key={req.id}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/projects/${req.projectGroupId}`}
                          className="text-sm font-semibold text-text-primary hover:text-primary"
                        >
                          {req.projectGroupTitle}
                        </Link>
                        <StatusPill status={req.status} />
                        <Badge variant="secondary">{req.desiredRole}</Badge>
                      </div>
                      <p className="text-xs text-text-secondary">
                        Gửi ngày {formatDateVi(req.createdAt)} · {req.message}
                      </p>
                    </div>

                    {req.status === "pending" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={busyId === req.id}
                        onClick={() => handleWithdraw(req.id)}
                      >
                        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rút yêu cầu</span>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </TabsContent>

      {/* Tab 4: My Recruitment Posts */}
      <TabsContent value="posts" className="space-y-4">
        {recruitmentPosts.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Bạn chưa có bài đăng tìm đồng đội nào"
            description="Đăng tin tìm nhóm hoặc tuyển thành viên tại bảng tin Tìm đồng đội."
            actionLabel="Đi tới Bảng tin"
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
                      <StatusPill status={post.projectType} />
                      <StatusPill status={post.moderationStatus} />
                    </div>
                    <StatusPill
                      status={post.isOpen ? "recruiting" : "closed"}
                      label={post.isOpen ? "Đang mở" : "Đã đóng"}
                    />
                  </div>
                  <CardTitle className="mt-2">{post.title}</CardTitle>
                  <CardDescription>
                    Đăng ngày {formatDateVi(post.createdAt)}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2 text-sm text-text-secondary">
                  <p className="line-clamp-3 text-text-primary">{post.content}</p>
                  {post.moderationStatus === "rejected" &&
                    post.rejectionReason && (
                      <div className="rounded-lg border border-[#FCA5A5] bg-[#FFEDEA] p-2.5 text-xs text-[#991B1B]">
                        Lý do từ chối: {post.rejectionReason}
                      </div>
                    )}
                </CardContent>

                <CardFooter className="border-t border-border pt-3">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/recruitment">Xem trên Bảng tin</Link>
                  </Button>
                  {post.isOpen && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={busyId === post.id}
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
