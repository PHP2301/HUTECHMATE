import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ContactRequestStatus, ConversationType } from "@/types/database";
import type { ChatMessageItem } from "@/types/domain";
import { cursorParamsSchema } from "./schemas";

export interface ConversationListItem {
  id: string;
  conversationType: ConversationType;
  title: string;
  projectGroupId: string | null;
  studyGroupId: string | null;
  directPeerId: string | null;
  directPeerName: string | null;
  lastMessageBody: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  updatedAt: string;
}

export interface ContactRequestItem {
  id: string;
  requesterId: string;
  requesterName: string;
  recipientId: string;
  recipientName: string;
  introMessage: string;
  status: ContactRequestStatus;
  createdAt: string;
  direction: "incoming" | "outgoing";
}

export interface MessageCursor {
  beforeCreatedAt: string;
  beforeId: string;
}

export interface MessagePageResult {
  items: ChatMessageItem[];
  nextCursor: MessageCursor | null;
  hasMore: boolean;
}

interface RawConversationMemberRow {
  conversation_id: string;
  user_id: string;
  last_read_at: string;
}

interface RawConversationRow {
  id: string;
  conversation_type: ConversationType;
  project_group_id: string | null;
  study_group_id: string | null;
  title: string | null;
  updated_at: string;
}

interface RawMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  client_message_id: string;
  body: string;
  created_at: string;
}

interface RawProfileNameRow {
  id: string;
  display_name: string;
}

interface RawContactRequestRow {
  id: string;
  requester_id: string;
  recipient_id: string;
  intro_message: string;
  status: ContactRequestStatus;
  created_at: string;
}

export async function listUserConversations(userId: string): Promise<ConversationListItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data: myMemberships } = await supabase
    .from("conversation_members")
    .select("conversation_id, user_id, last_read_at")
    .eq("user_id", userId)
    .is("left_at", null);

  const membershipRows = (myMemberships ?? []) as RawConversationMemberRow[];
  if (membershipRows.length === 0) {
    return [];
  }

  const convIds = membershipRows.map((row) => row.conversation_id);
  const lastReadByConv = new Map<string, string>(
    membershipRows.map((row) => [row.conversation_id, row.last_read_at]),
  );

  const [convRes, membersRes, messagesRes] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, conversation_type, project_group_id, study_group_id, title, updated_at")
      .in("id", convIds)
      .order("updated_at", { ascending: false }),
    supabase
      .from("conversation_members")
      .select("conversation_id, user_id, last_read_at")
      .in("conversation_id", convIds)
      .is("left_at", null),
    supabase
      .from("messages")
      .select("id, conversation_id, sender_id, client_message_id, body, created_at")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(Math.min(convIds.length * 25, 300)),
  ]);

  const conversations = (convRes.data ?? []) as RawConversationRow[];
  const allMembers = (membersRes.data ?? []) as RawConversationMemberRow[];
  const recentMessages = (messagesRes.data ?? []) as RawMessageRow[];

  const peerIds = new Set<string>();
  const peerByConv = new Map<string, string>();
  for (const m of allMembers) {
    if (m.user_id !== userId) {
      peerIds.add(m.user_id);
      if (!peerByConv.has(m.conversation_id)) {
        peerByConv.set(m.conversation_id, m.user_id);
      }
    }
  }

  const peerNames = new Map<string, string>();
  if (peerIds.size > 0) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", Array.from(peerIds));
    for (const p of (profileRows ?? []) as RawProfileNameRow[]) {
      peerNames.set(p.id, p.display_name);
    }
  }

  const latestByConv = new Map<string, RawMessageRow>();
  const unreadByConv = new Map<string, number>();

  for (const msg of recentMessages) {
    if (!latestByConv.has(msg.conversation_id)) {
      latestByConv.set(msg.conversation_id, msg);
    }
    const lastReadAt = lastReadByConv.get(msg.conversation_id);
    if (msg.sender_id !== userId && lastReadAt && msg.created_at > lastReadAt) {
      unreadByConv.set(msg.conversation_id, (unreadByConv.get(msg.conversation_id) ?? 0) + 1);
    }
  }

  return conversations.map((conv) => {
    const directPeerId =
      conv.conversation_type === "direct" ? (peerByConv.get(conv.id) ?? null) : null;
    const directPeerName = directPeerId ? (peerNames.get(directPeerId) ?? "Sinh viên") : null;
    const latest = latestByConv.get(conv.id);

    const fallbackTitle =
      conv.conversation_type === "direct"
        ? (directPeerName ?? "Trò chuyện riêng")
        : conv.conversation_type === "study_group"
          ? "Nhóm học vượt"
          : "Nhóm đồ án";

    return {
      id: conv.id,
      conversationType: conv.conversation_type,
      title: conv.title?.trim() || fallbackTitle,
      projectGroupId: conv.project_group_id,
      studyGroupId: conv.study_group_id,
      directPeerId,
      directPeerName,
      lastMessageBody: latest?.body ?? null,
      lastMessageAt: latest?.created_at ?? null,
      unreadCount: unreadByConv.get(conv.id) ?? 0,
      updatedAt: conv.updated_at,
    };
  });
}

export async function listContactRequests(userId: string): Promise<ContactRequestItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return [];
  }

  const { data } = await supabase
    .from("contact_requests")
    .select("id, requester_id, recipient_id, intro_message, status, created_at")
    .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = (data ?? []) as RawContactRequestRow[];
  if (rows.length === 0) {
    return [];
  }

  const profileIds = Array.from(
    new Set(rows.flatMap((row) => [row.requester_id, row.recipient_id])),
  );

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", profileIds);

  const nameMap = new Map<string, string>(
    ((profiles ?? []) as RawProfileNameRow[]).map((p) => [p.id, p.display_name]),
  );

  return rows.map((row) => ({
    id: row.id,
    requesterId: row.requester_id,
    requesterName: nameMap.get(row.requester_id) ?? "Sinh viên",
    recipientId: row.recipient_id,
    recipientName: nameMap.get(row.recipient_id) ?? "Sinh viên",
    introMessage: row.intro_message,
    status: row.status,
    createdAt: row.created_at,
    direction: row.recipient_id === userId ? "incoming" : "outgoing",
  }));
}

export async function listMessagesCursor(
  conversationId: string,
  beforeCreatedAt?: string,
  beforeId?: string,
  limit = 30,
): Promise<MessagePageResult> {
  const parsed = cursorParamsSchema.safeParse({
    conversationId,
    beforeCreatedAt,
    beforeId,
    limit,
  });

  if (!parsed.success) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const safeLimit = parsed.data.limit;
  let query = supabase
    .from("messages")
    .select("id, conversation_id, sender_id, client_message_id, body, created_at")
    .eq("conversation_id", parsed.data.conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(safeLimit + 1);

  if (parsed.data.beforeCreatedAt && parsed.data.beforeId) {
    query = query.or(
      `created_at.lt.${parsed.data.beforeCreatedAt},and(created_at.eq.${parsed.data.beforeCreatedAt},id.lt.${parsed.data.beforeId})`,
    );
  } else if (parsed.data.beforeCreatedAt) {
    query = query.lt("created_at", parsed.data.beforeCreatedAt);
  }

  const { data, error } = await query;
  if (error || !data) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const rows = data as RawMessageRow[];
  const hasMore = rows.length > safeLimit;
  const pageRowsDesc = hasMore ? rows.slice(0, safeLimit) : rows;
  const oldestRow = pageRowsDesc[pageRowsDesc.length - 1];

  const senderIds = Array.from(new Set(pageRowsDesc.map((r) => r.sender_id)));
  const senderMap = new Map<string, string>();
  if (senderIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", senderIds);
    for (const p of (profiles ?? []) as RawProfileNameRow[]) {
      senderMap.set(p.id, p.display_name);
    }
  }

  const ascendingItems: ChatMessageItem[] = [...pageRowsDesc]
    .reverse()
    .map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      senderId: row.sender_id,
      senderName: senderMap.get(row.sender_id) ?? "Sinh viên",
      clientMessageId: row.client_message_id,
      body: row.body,
      createdAt: row.created_at,
      deliveryState: "sent",
    }));

  return {
    items: ascendingItems,
    hasMore,
    nextCursor:
      hasMore && oldestRow
        ? {
            beforeCreatedAt: oldestRow.created_at,
            beforeId: oldestRow.id,
          }
        : null,
  };
}

export async function getConversationParticipantNames(
  conversationId: string,
): Promise<Record<string, string>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {};
  }

  const { data: members } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId);

  const userIds = ((members ?? []) as Array<{ user_id: string }>).map((m) => m.user_id);
  if (userIds.length === 0) {
    return {};
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", userIds);

  const result: Record<string, string> = {};
  for (const p of (profiles ?? []) as RawProfileNameRow[]) {
    result[p.id] = p.display_name;
  }
  return result;
}
