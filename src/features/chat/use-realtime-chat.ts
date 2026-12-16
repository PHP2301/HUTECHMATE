"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ChatMessageItem } from "@/types/domain";
import {
  fetchOlderMessagesAction,
  markConversationReadAction,
  sendMessageAction,
} from "./actions";
import type { MessageCursor } from "./queries";
import {
  enqueueOptimisticMessage,
  markMessageFailed,
  markMessageSent,
  mergeRealtimeMessage,
  prependOlderMessages,
  reconcileMissedMessages,
} from "./state";

export type RealtimeConnectionStatus =
  | "idle"
  | "connecting"
  | "subscribed"
  | "reconnecting"
  | "revoked"
  | "error";

interface RawRealtimeMessagePayload {
  id: string;
  conversation_id: string;
  sender_id: string;
  client_message_id: string;
  body: string;
  created_at: string;
}

interface RawRealtimeMemberPayload {
  conversation_id: string;
  user_id: string;
  left_at: string | null;
}

export interface UseRealtimeChatOptions {
  conversationId: string | null;
  currentUserId: string;
  currentUserName: string;
  initialMessages: ChatMessageItem[];
  initialCursor: MessageCursor | null;
  initialHasMore: boolean;
  participantNames?: Record<string, string>;
}

export interface UseRealtimeChatResult {
  messages: ChatMessageItem[];
  hasMore: boolean;
  isLoadingOlder: boolean;
  connectionStatus: RealtimeConnectionStatus;
  membershipRevoked: boolean;
  errorMessage: string | null;
  sendMessage: (rawBody: string) => Promise<void>;
  retryMessage: (clientMessageId: string) => Promise<void>;
  loadOlderMessages: () => Promise<void>;
  clearError: () => void;
}

function generateClientMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useRealtimeChat({
  conversationId,
  currentUserId,
  currentUserName,
  initialMessages,
  initialCursor,
  initialHasMore,
  participantNames = {},
}: UseRealtimeChatOptions): UseRealtimeChatResult {
  const initialStatus: RealtimeConnectionStatus = !conversationId
    ? "idle"
    : isSupabaseConfigured()
      ? "connecting"
      : "error";

  const [prevConversationId, setPrevConversationId] = useState<string | null>(conversationId);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [cursor, setCursor] = useState<MessageCursor | null>(initialCursor);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [isLoadingOlder, setIsLoadingOlder] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] =
    useState<RealtimeConnectionStatus>(initialStatus);
  const [membershipRevoked, setMembershipRevoked] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (conversationId !== prevConversationId) {
    setPrevConversationId(conversationId);
    setMessages(initialMessages);
    setCursor(initialCursor);
    setHasMore(initialHasMore);
    setIsLoadingOlder(false);
    setMembershipRevoked(false);
    setErrorMessage(null);
    setConnectionStatus(initialStatus);
  }

  const messagesRef = useRef<ChatMessageItem[]>(messages);
  const namesRef = useRef<Record<string, string>>({
    [currentUserId]: currentUserName,
    ...participantNames,
  });

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    const seeded: Record<string, string> = {
      [currentUserId]: currentUserName,
      ...participantNames,
    };
    for (const msg of initialMessages) {
      if (msg.senderName) {
        seeded[msg.senderId] = msg.senderName;
      }
    }
    namesRef.current = seeded;
  }, [conversationId, currentUserId, currentUserName, initialMessages, participantNames]);

  useEffect(() => {
    if (!conversationId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let cancelled = false;
    let activeChannel: RealtimeChannel | null = null;

    const resolveSenderName = async (senderId: string): Promise<string> => {
      const cached = namesRef.current[senderId];
      if (cached) {
        return cached;
      }
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", senderId)
        .maybeSingle();
      const resolved = data?.display_name ?? "Sinh viên";
      namesRef.current[senderId] = resolved;
      return resolved;
    };

    // A retry can be acknowledged before the first reconnect query finishes.
    // Only a completed, ordered fetch can advance this cursor past messages from other people.
    const latest = messagesRef.current.at(-1);
    let syncedThrough = latest ? { time: latest.createdAt, id: latest.id } : null;
    const syncMissedAndCheckMembership = async (): Promise<void> => {
      const { data: memberRow, error: memberErr } = await supabase
        .from("conversation_members")
        .select("left_at")
        .eq("conversation_id", conversationId)
        .eq("user_id", currentUserId)
        .maybeSingle();

      if (cancelled) {
        return;
      }

      if (memberErr) {
        setConnectionStatus("reconnecting");
        return;
      }
      if (!memberRow || memberRow.left_at !== null) {
        setMessages([]);
        revoked = true;
        setMembershipRevoked(true);
        setConnectionStatus("revoked");
        setErrorMessage("Quyền truy cập cuộc trò chuyện này đã bị thu hồi.");
        if (activeChannel) {
          void supabase.removeChannel(activeChannel);
        }
        return;
      }

      // A single reconnect can span many pages. A composite cursor also handles equal timestamps.
      const typedRows: RawRealtimeMessagePayload[] = [];
      let boundary: { time: string; id: string } | null = syncedThrough;
      for (;;) {
        let query = supabase.from("messages")
          .select("id, conversation_id, sender_id, client_message_id, body, created_at")
          .eq("conversation_id", conversationId)
          .order("created_at").order("id").limit(50);
        if (boundary) {
          query = query.or(`created_at.gt.${boundary.time},and(created_at.eq.${boundary.time},id.gt.${boundary.id})`);
        }
        const { data, error } = await query;
        if (cancelled || revoked || error || !data) return;
        typedRows.push(...data);
        const last = data.at(-1);
        if (!last || data.length < 50) break;
        boundary = { time: last.created_at, id: last.id };
      }
      if (!typedRows.length) return;

      const missingSenderIds = Array.from(
        new Set(typedRows.map((r) => r.sender_id).filter((id) => !namesRef.current[id])),
      );
      if (missingSenderIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", missingSenderIds);
        for (const p of (profs ?? []) as Array<{ id: string; display_name: string }>) {
          namesRef.current[p.id] = p.display_name;
        }
      }

      if (cancelled || revoked) return;
      const newest = typedRows.at(-1);
      if (newest) syncedThrough = { time: newest.created_at, id: newest.id };

      const mapped: ChatMessageItem[] = typedRows.map((row) => ({
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        senderName: namesRef.current[row.sender_id] ?? "Sinh viên",
        clientMessageId: row.client_message_id,
        body: row.body,
        createdAt: row.created_at,
        deliveryState: "sent",
      }));

      setMessages((prev) => reconcileMissedMessages(prev, mapped));
      void markConversationReadAction({ conversationId });
    };

    let subscribed = false;
    let revoked = false;
    let syncing = false;
    const catchUp = async () => {
      if (cancelled || revoked || syncing || !navigator.onLine) return;
      syncing = true;
      try {
        await syncMissedAndCheckMembership();
      } finally {
        syncing = false;
      }
    };

    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload: RealtimePostgresChangesPayload<RawRealtimeMessagePayload>) => {
          if (cancelled) {
            return;
          }
          const row = payload.new as RawRealtimeMessagePayload;
          if (!row?.id || row.conversation_id !== conversationId) {
            return;
          }
          void resolveSenderName(row.sender_id).then((senderName) => {
            if (cancelled) {
              return;
            }
            setMessages((prev) =>
              mergeRealtimeMessage(prev, {
                id: row.id,
                conversationId: row.conversation_id,
                senderId: row.sender_id,
                senderName,
                clientMessageId: row.client_message_id,
                body: row.body,
                createdAt: row.created_at,
                deliveryState: "sent",
              }),
            );
            if (row.sender_id !== currentUserId) {
              void markConversationReadAction({ conversationId });
            }
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversation_members",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload: RealtimePostgresChangesPayload<RawRealtimeMemberPayload>) => {
          if (cancelled) {
            return;
          }
          const updated = payload.new as RawRealtimeMemberPayload;
          if (updated?.user_id === currentUserId && updated.left_at !== null) {
            revoked = true;
            setMessages([]);
            setMembershipRevoked(true);
            setConnectionStatus("revoked");
            setErrorMessage("Bạn không còn là thành viên của cuộc trò chuyện này.");
            void supabase.removeChannel(channel);
          }
        },
      )
      .subscribe((status) => {
        if (cancelled) {
          return;
        }
        subscribed = status === "SUBSCRIBED";
        if (revoked) return;
        if (subscribed) {
          setConnectionStatus("subscribed");
          void catchUp();
        } else if (status === "TIMED_OUT" || status === "CHANNEL_ERROR") {
          setConnectionStatus("reconnecting");
        } else if (status === "CLOSED") {
          setConnectionStatus((prev) => (prev === "revoked" ? "revoked" : "idle"));
        }
      });

    activeChannel = channel;
    void catchUp();
    window.addEventListener("online", catchUp);
    window.addEventListener("focus", catchUp);
    const fallback = setInterval(() => {
      if (!subscribed && !document.hidden) void catchUp();
    }, 6000);

    return () => {
      clearInterval(fallback);
      window.removeEventListener("online", catchUp);
      window.removeEventListener("focus", catchUp);
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId]);

  const dispatchMessage = useCallback(
    async (clientMessageId: string, bodyText: string): Promise<void> => {
      if (!conversationId || membershipRevoked) {
        return;
      }

      setErrorMessage(null);
      setMessages((prev) =>
        enqueueOptimisticMessage(prev, {
          conversationId,
          senderId: currentUserId,
          senderName: currentUserName,
          clientMessageId,
          body: bodyText,
        }),
      );

      const res = await sendMessageAction({
        conversationId,
        clientMessageId,
        body: bodyText,
      }).catch(() => null);

      if (!res) {
        setMessages((prev) => markMessageFailed(prev, clientMessageId));
        setErrorMessage("Chưa gửi được tin. Kiểm tra kết nối rồi thử lại.");
        return;
      }
      if (!res.ok) {
        setMessages((prev) => markMessageFailed(prev, clientMessageId));
        setErrorMessage(res.error.message);
        if (res.error.code === "FORBIDDEN") {
          setMembershipRevoked(true);
          setConnectionStatus("revoked");
        }
        return;
      }

      setMessages((prev) => markMessageSent(prev, clientMessageId, res.data));
    },
    [conversationId, currentUserId, currentUserName, membershipRevoked],
  );

  const sendMessage = useCallback(
    async (rawBody: string): Promise<void> => {
      const trimmed = rawBody.trim();
      if (!trimmed || !conversationId || membershipRevoked) {
        return;
      }
      const clientMessageId = generateClientMessageId();
      await dispatchMessage(clientMessageId, trimmed);
    },
    [conversationId, dispatchMessage, membershipRevoked],
  );

  const retryMessage = useCallback(
    async (clientMessageId: string): Promise<void> => {
      const target = messagesRef.current.find((m) => m.clientMessageId === clientMessageId);
      if (!target || target.deliveryState !== "failed") {
        return;
      }
      await dispatchMessage(clientMessageId, target.body);
    },
    [dispatchMessage],
  );

  const loadOlderMessages = useCallback(async (): Promise<void> => {
    if (!conversationId || !hasMore || isLoadingOlder || !cursor) {
      return;
    }

    setIsLoadingOlder(true);
    try {
      const res = await fetchOlderMessagesAction({
        conversationId,
        beforeCreatedAt: cursor.beforeCreatedAt,
        beforeId: cursor.beforeId,
        limit: 30,
      }).catch(() => null);

      if (!res) {
        setErrorMessage("Không tải được lịch sử. Hãy kiểm tra kết nối và thử lại.");
        return;
      }
      if (!res.ok) {
        setErrorMessage(res.error.message);
        if (res.error.code === "FORBIDDEN") {
          setMembershipRevoked(true);
          setConnectionStatus("revoked");
        }
        return;
      }

      setMessages((prev) => prependOlderMessages(prev, res.data.items));
      setCursor(res.data.nextCursor);
      setHasMore(res.data.hasMore);
    } finally {
      setIsLoadingOlder(false);
    }
  }, [conversationId, cursor, hasMore, isLoadingOlder]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return {
    messages,
    hasMore,
    isLoadingOlder,
    connectionStatus,
    membershipRevoked,
    errorMessage,
    sendMessage,
    retryMessage,
    loadOlderMessages,
    clearError,
  };
}
