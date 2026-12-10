"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Flag,
  MessageSquare,
  RefreshCw,
  Send,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusPill } from "@/components/shared/status-pill";
import {
  markConversationReadAction,
  respondContactRequestAction,
} from "@/features/chat/actions";
import type {
  ContactRequestItem,
  ConversationListItem,
  MessageCursor,
} from "@/features/chat/queries";
import { useRealtimeChat } from "@/features/chat/use-realtime-chat";
import { submitReportAction } from "@/features/moderation/actions";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTimeVi, formatTimeShortVi } from "@/lib/utils/format";
import type { ChatMessageItem } from "@/types/domain";

export interface MessagesWorkspaceProps {
  currentUserId: string;
  currentUserName: string;
  conversations: ConversationListItem[];
  contactRequests: ContactRequestItem[];
  activeConversationId: string | null;
  initialMessages: ChatMessageItem[];
  initialCursor: MessageCursor | null;
  initialHasMore: boolean;
  participantNames: Record<string, string>;
}

const CONNECTION_LABELS: Record<string, { label: string; tone: string }> = {
  idle: { label: "Chưa kết nối", tone: "text-[#6B5B65]" },
  connecting: { label: "Đang kết nối realtime...", tone: "text-[#6B5B65]" },
  subscribed: { label: "Đã kết nối trực tiếp", tone: "text-[#15803D]" },
  reconnecting: { label: "Đang kết nối lại...", tone: "text-[#B45309]" },
  revoked: { label: "Đã thu hồi quyền truy cập", tone: "text-[#DC2626]" },
  error: { label: "Chế độ ngoại tuyến (chưa cấu hình Realtime)", tone: "text-[#6B5B65]" },
};

interface ActiveThreadPaneProps {
  conversation: ConversationListItem;
  currentUserId: string;
  currentUserName: string;
  initialMessages: ChatMessageItem[];
  initialCursor: MessageCursor | null;
  initialHasMore: boolean;
  participantNames: Record<string, string>;
  onBackMobile: () => void;
}

function ActiveThreadPane({
  conversation,
  currentUserId,
  currentUserName,
  initialMessages,
  initialCursor,
  initialHasMore,
  participantNames,
  onBackMobile,
}: ActiveThreadPaneProps) {
  const { toast } = useToast();
  const [draftBody, setDraftBody] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const [reportTargetMsgId, setReportTargetMsgId] = React.useState<string | null>(null);
  const [reportReason, setReportReason] = React.useState("");
  const [reportDetails, setReportDetails] = React.useState("");
  const [reportErrors, setReportErrors] = React.useState<string[]>([]);
  const [reportSubmitting, setReportSubmitting] = React.useState(false);

  const bottomRef = React.useRef<HTMLDivElement>(null);

  const {
    messages,
    hasMore,
    isLoadingOlder,
    connectionStatus,
    membershipRevoked,
    errorMessage,
    sendMessage,
    retryMessage,
    loadOlderMessages,
  } = useRealtimeChat({
    conversationId: conversation.id,
    currentUserId,
    currentUserName,
    initialMessages,
    initialCursor,
    initialHasMore,
    participantNames,
  });

  React.useEffect(() => {
    void markConversationReadAction({ conversationId: conversation.id });
  }, [conversation.id]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages.length, conversation.id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = draftBody.trim();
    if (!trimmed || sending || membershipRevoked) {
      return;
    }
    setSending(true);
    setDraftBody("");
    try {
      await sendMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reportTargetMsgId) return;
    if (reportReason.trim().length < 4) {
      setReportErrors(["Lý do báo cáo phải có ít nhất 4 ký tự."]);
      return;
    }
    setReportSubmitting(true);
    setReportErrors([]);
    try {
      const res = await submitReportAction({
        targetType: "message",
        targetId: reportTargetMsgId,
        reason: reportReason,
        details: reportDetails,
      });
      if (!res.ok) {
        setReportErrors([res.error.message]);
        return;
      }
      toast({
        title: "Đã gửi báo cáo tin nhắn",
        description: "Quản trị viên sẽ xem xét trích đoạn tin nhắn bị báo cáo.",
        variant: "success",
      });
      setReportTargetMsgId(null);
      setReportReason("");
      setReportDetails("");
    } finally {
      setReportSubmitting(false);
    }
  };

  const statusMeta = CONNECTION_LABELS[connectionStatus] ?? CONNECTION_LABELS.idle!;

  return (
    <Card className="flex h-[680px] max-h-[calc(100vh-13rem)] min-h-[420px] sm:min-h-[480px] flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-[#F3DCE6] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBackMobile}
            aria-label="Quay lại danh sách trò chuyện"
            className="lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <CardTitle className="truncate text-base">{conversation.title}</CardTitle>
            <p className={cn("text-xs", statusMeta.tone)}>{statusMeta.label}</p>
          </div>
        </div>
        <Badge variant="outline" className="shrink-0">
          {conversation.conversationType === "direct"
            ? "Trò chuyện 1-1"
            : conversation.conversationType === "project_group"
              ? "Nhóm đồ án"
              : "Nhóm học vượt"}
        </Badge>
      </CardHeader>

      {(membershipRevoked || errorMessage) && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-[#FCA5A5] bg-[#FFEDEA] px-4 py-2.5 text-xs text-[#991B1B]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} aria-hidden="true" />
          <span>{errorMessage ?? "Quyền truy cập cuộc trò chuyện này đã bị thu hồi."}</span>
        </div>
      )}

      <CardContent className="flex-1 overflow-y-auto bg-[#FDF8FA] p-4 space-y-3">
        {hasMore && (
          <div className="flex justify-center pb-2">
            <Button
              variant="outline"
              size="sm"
              loading={isLoadingOlder}
              onClick={() => void loadOlderMessages()}
            >
              Tải tin nhắn cũ hơn
            </Button>
          </div>
        )}

        {messages.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="Chưa có tin nhắn nào"
            description="Hãy gửi lời chào để bắt đầu trao đổi cùng thành viên."
            className="border-none bg-transparent py-10"
          />
        ) : (
          <div className="space-y-2.5">
            {messages.map((msg) => {
              const isOwn = msg.senderId === currentUserId;
              return (
                <div
                  key={`${msg.senderId}:${msg.clientMessageId}`}
                  className={cn("flex flex-col gap-1", isOwn ? "items-end" : "items-start")}
                >
                  <div className="flex items-center gap-2 text-[11px] text-[#6B5B65]">
                    <span className="font-medium text-[#1F1219]">
                      {isOwn ? "Bạn" : msg.senderName}
                    </span>
                    <span className="tabular-nums">{formatTimeShortVi(msg.createdAt)}</span>
                  </div>

                  <div className="group flex max-w-[85%] items-end gap-1.5 sm:max-w-[75%]">
                    {!isOwn && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 sm:h-7 sm:w-7 opacity-80 sm:opacity-0 transition-opacity sm:group-hover:opacity-100 focus-visible:opacity-100 shrink-0"
                        aria-label="Báo cáo tin nhắn này"
                        onClick={() => {
                          setReportTargetMsgId(msg.id);
                          setReportReason("");
                          setReportDetails("");
                          setReportErrors([]);
                        }}
                      >
                        <Flag className="h-3.5 w-3.5 text-[#6B5B65]" strokeWidth={1.75} aria-hidden="true" />
                      </Button>
                    )}

                    <div
                      className={cn(
                        "rounded-xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap motion-safe:message-in",
                        isOwn
                          ? "bg-[#BE185D] text-white"
                          : "border border-[#F3DCE6] bg-[#FFFFFF] text-[#1F1219]",
                      )}
                    >
                      {msg.body}
                    </div>
                  </div>

                  {isOwn && msg.deliveryState === "sending" && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#6B5B65]">
                      <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      Đang gửi...
                    </span>
                  )}

                  {isOwn && msg.deliveryState === "failed" && (
                    <div className="flex items-center gap-2 text-[11px] text-[#DC2626]">
                      <span>Gửi thất bại</span>
                      <button
                        type="button"
                        onClick={() => void retryMessage(msg.clientMessageId)}
                        className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:text-[#991B1B] cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        Thử lại
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div ref={bottomRef} />
      </CardContent>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#F3DCE6] bg-[#FFFFFF] p-3"
      >
        <Input
          aria-label="Nội dung tin nhắn"
          placeholder={
            membershipRevoked
              ? "Bạn không còn quyền gửi tin nhắn trong phòng này"
              : "Nhập tin nhắn (tối đa 2000 ký tự)..."
          }
          value={draftBody}
          onChange={(e) => setDraftBody(e.target.value)}
          disabled={membershipRevoked}
          maxLength={2000}
        />
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={membershipRevoked || !draftBody.trim() || sending}
          aria-label="Gửi tin nhắn"
        >
          <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Gửi</span>
        </Button>
      </form>

      <Dialog
        open={Boolean(reportTargetMsgId)}
        onOpenChange={(open) => {
          if (!open) setReportTargetMsgId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo cáo tin nhắn vi phạm</DialogTitle>
            <DialogDescription>
              Chỉ trích đoạn của tin nhắn này được gửi kèm báo cáo để Quản trị viên xem xét.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
            <ErrorSummary errors={reportErrors} />
            <Field id="report-reason">
              <FieldLabel required>Lý do báo cáo</FieldLabel>
              <Input
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Ví dụ: Ngôn từ thiếu tôn trọng hoặc spam"
                maxLength={120}
                error={reportErrors.length > 0}
              />
              <FieldError>{reportErrors[0]}</FieldError>
            </Field>
            <Field id="report-details">
              <FieldLabel>Chi tiết bổ sung (tùy chọn)</FieldLabel>
              <Textarea
                id="report-details"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Mô tả ngắn gọn ngữ cảnh nếu cần..."
                maxLength={1000}
              />
            </Field>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setReportTargetMsgId(null)}
                disabled={reportSubmitting}
              >
                Hủy
              </Button>
              <Button type="submit" variant="destructive" loading={reportSubmitting}>
                Gửi báo cáo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function MessagesWorkspace({
  currentUserId,
  currentUserName,
  conversations,
  contactRequests,
  activeConversationId,
  initialMessages,
  initialCursor,
  initialHasMore,
  participantNames,
}: MessagesWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [mobileView, setMobileView] = React.useState<"list" | "thread">(
    activeConversationId ? "thread" : "list",
  );
  const [respondingId, setRespondingId] = React.useState<string | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const incomingPendingCount = contactRequests.filter(
    (r) => r.direction === "incoming" && r.status === "pending",
  ).length;

  const filteredConversations = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchTerm]);

  const handleSelectConversation = (conversationId: string) => {
    setMobileView("thread");
    router.push(`/messages?c=${conversationId}`);
  };

  const handleRespondContact = async (requestId: string, accept: boolean) => {
    setRespondingId(requestId);
    try {
      const res = await respondContactRequestAction({ requestId, accept });
      if (!res.ok) {
        toast({
          title: "Không thể xử lý yêu cầu",
          description: res.error.message,
          variant: "error",
        });
        return;
      }
      toast({
        title: accept ? "Đã chấp nhận kết nối" : "Đã từ chối yêu cầu",
        description: accept
          ? "Cuộc trò chuyện trực tiếp đã sẵn sàng."
          : "Yêu cầu kết nối đã được đóng.",
        variant: accept ? "success" : "default",
      });
      if (accept && res.data.conversationId) {
        setMobileView("thread");
        router.push(`/messages?c=${res.data.conversationId}`);
      }
      router.refresh();
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Conversations & Contact Requests */}
      <div
        className={cn(
          "min-w-0 lg:col-span-4 space-y-4",
          mobileView === "thread" && activeConversation ? "hidden lg:block" : "block",
        )}
      >
        <Tabs defaultValue="conversations">
          <TabsList className="w-full">
            <TabsTrigger value="conversations" className="flex-1">
              <MessageSquare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Hội thoại ({conversations.length})</span>
            </TabsTrigger>
            <TabsTrigger value="requests" className="flex-1">
              <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Lời mời{incomingPendingCount > 0 ? ` (${incomingPendingCount})` : ""}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="conversations" className="space-y-3">
            <Input
              aria-label="Tìm kiếm cuộc trò chuyện"
              placeholder="Tìm theo tên nhóm hoặc bạn học..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            {filteredConversations.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Chưa có cuộc trò chuyện nào"
                description="Tham gia nhóm đồ án, nhóm học vượt hoặc gửi lời mời kết nối để bắt đầu nhắn tin."
              />
            ) : (
              <div className="space-y-2">
                {filteredConversations.map((conv) => {
                  const isActive = conv.id === activeConversation?.id;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={cn(
                        "w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]",
                        isActive
                          ? "border-[#BE185D] bg-[#FCE7F3]/70"
                          : "border-[#F3DCE6] bg-[#FFFFFF] hover:bg-[#FDF2F8]/60",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[#1F1219]">
                          {conv.title}
                        </p>
                        {conv.unreadCount > 0 && (
                          <Badge variant="primary" className="shrink-0 tabular-nums">
                            {conv.unreadCount} mới
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-[#6B5B65]">
                        {conv.lastMessageBody ?? "Chưa có tin nhắn"}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B5B65]">
                        <span>
                          {conv.conversationType === "direct"
                            ? "1-1"
                            : conv.conversationType === "project_group"
                              ? "Nhóm đồ án"
                              : "Nhóm học vượt"}
                        </span>
                        <span>
                          {formatRelativeTimeVi(conv.lastMessageAt ?? conv.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="requests" className="space-y-2.5">
            {contactRequests.length === 0 ? (
              <EmptyState
                icon={UserPlus}
                title="Chưa có lời mời liên hệ"
                description="Các yêu cầu trò chuyện riêng 1-1 sẽ xuất hiện tại đây."
              />
            ) : (
              contactRequests.map((req) => (
                <Card key={req.id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1F1219]">
                          {req.direction === "incoming"
                            ? req.requesterName
                            : `Gửi đến ${req.recipientName}`}
                        </p>
                        <p className="text-xs text-[#6B5B65]">
                          {formatRelativeTimeVi(req.createdAt)}
                        </p>
                      </div>
                      <StatusPill status={req.status} />
                    </div>
                    <p className="text-xs leading-relaxed text-[#1F1219]">
                      {req.introMessage}
                    </p>
                    {req.direction === "incoming" && req.status === "pending" && (
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={respondingId === req.id}
                          onClick={() => void handleRespondContact(req.id, true)}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Chấp nhận
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={respondingId === req.id}
                          onClick={() => void handleRespondContact(req.id, false)}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Từ chối
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Right Pane: Active Thread */}
      <div
        className={cn(
          "min-w-0 lg:col-span-8",
          mobileView === "list" && activeConversation ? "hidden lg:block" : "block",
        )}
      >
        {activeConversation ? (
          <ActiveThreadPane
            key={activeConversation.id}
            conversation={activeConversation}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            initialMessages={initialMessages}
            initialCursor={initialCursor}
            initialHasMore={initialHasMore}
            participantNames={participantNames}
            onBackMobile={() => setMobileView("list")}
          />
        ) : (
          <EmptyState
            icon={MessageSquare}
            title="Chọn một cuộc trò chuyện"
            description="Chọn hội thoại ở danh sách bên trái để xem lịch sử tin nhắn và trao đổi trực tiếp."
            className="min-h-[360px]"
          />
        )}
      </div>
    </div>
  );
}
