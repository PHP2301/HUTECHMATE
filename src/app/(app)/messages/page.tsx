import { requireAuthPage } from "@/lib/auth/guards";
import { PageTransition } from "@/components/motion/page-transition";
import { PageHeader } from "@/components/shared/page-header";
import { MessagesWorkspace } from "@/features/chat/components/messages-workspace";
import {
  getConversationParticipantNames,
  listContactRequests,
  listMessagesCursor,
  listUserConversations,
} from "@/features/chat/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tin nhắn — UniMate",
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const user = await requireAuthPage("/login");
  const params = await searchParams;

  const [conversations, contactRequests] = await Promise.all([
    listUserConversations(user.userId),
    listContactRequests(user.userId),
  ]);

  const requestedId = params.c?.trim();
  const activeConversationId =
    requestedId && conversations.some((c) => c.id === requestedId)
      ? requestedId
      : (conversations[0]?.id ?? null);

  const [messagePage, participantNames] = activeConversationId
    ? await Promise.all([
        listMessagesCursor(activeConversationId, undefined, undefined, 30),
        getConversationParticipantNames(activeConversationId),
      ])
    : [{ items: [], nextCursor: null, hasMore: false }, {}];

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="Tin nhắn & Kết nối"
        description="Trao đổi trực tiếp với các thành viên nhóm đồ án, nhóm học vượt hoặc kết nối 1-1 đã chấp nhận."
      />
      <MessagesWorkspace
        currentUserId={user.userId}
        currentUserName={user.displayName}
        conversations={conversations}
        contactRequests={contactRequests}
        activeConversationId={activeConversationId}
        initialMessages={messagePage.items}
        initialCursor={messagePage.nextCursor}
        initialHasMore={messagePage.hasMore}
        participantNames={participantNames}
      />
    </PageTransition>
  );
}
