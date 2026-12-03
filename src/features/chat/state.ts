import type { ChatMessageItem } from "@/types/domain";

export interface OptimisticMessageDraft {
  id?: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  clientMessageId: string;
  body: string;
  createdAt?: string;
}

function compareMessagesAsc(a: ChatMessageItem, b: ChatMessageItem): number {
  const timeA = Date.parse(a.createdAt);
  const timeB = Date.parse(b.createdAt);
  if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
    return timeA - timeB;
  }
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  if (a.id === b.id) {
    return 0;
  }
  return a.id < b.id ? -1 : 1;
}

function findIndexByMessageIdentity(
  messages: ReadonlyArray<ChatMessageItem>,
  target: { id?: string; clientMessageId?: string; senderId?: string },
): number {
  if (target.id) {
    const byId = messages.findIndex((m) => m.id === target.id);
    if (byId !== -1) {
      return byId;
    }
  }
  if (target.clientMessageId) {
    const byClient = messages.findIndex((m) => {
      if (m.clientMessageId !== target.clientMessageId) {
        return false;
      }
      if (target.senderId) {
        return m.senderId === target.senderId;
      }
      return true;
    });
    if (byClient !== -1) {
      return byClient;
    }
  }
  return -1;
}

function insertOrderedPreservingRefs(
  messages: ReadonlyArray<ChatMessageItem>,
  incoming: ChatMessageItem,
): ChatMessageItem[] {
  if (messages.length === 0) {
    return [incoming];
  }
  const last = messages[messages.length - 1];
  if (last && compareMessagesAsc(last, incoming) <= 0) {
    return [...messages, incoming];
  }
  const next = [...messages, incoming];
  next.sort(compareMessagesAsc);
  return next;
}

/**
 * Adds a pending optimistic message or resets an existing failed message with the same clientMessageId to "sending".
 * Never creates duplicate entries for the same clientMessageId.
 */
export function enqueueOptimisticMessage(
  messages: ChatMessageItem[],
  draft: OptimisticMessageDraft,
): ChatMessageItem[] {
  const existingIdx = findIndexByMessageIdentity(messages, {
    clientMessageId: draft.clientMessageId,
    senderId: draft.senderId,
  });

  if (existingIdx !== -1) {
    const existing = messages[existingIdx];
    if (!existing) {
      return messages;
    }
    if (existing.deliveryState === "failed") {
      const updated = [...messages];
      updated[existingIdx] = {
        ...existing,
        body: draft.body,
        deliveryState: "sending",
      };
      return updated;
    }
    return messages;
  }

  const optimistic: ChatMessageItem = {
    id: draft.id ?? draft.clientMessageId,
    conversationId: draft.conversationId,
    senderId: draft.senderId,
    senderName: draft.senderName,
    clientMessageId: draft.clientMessageId,
    body: draft.body,
    createdAt: draft.createdAt ?? new Date().toISOString(),
    deliveryState: "sending",
  };

  return insertOrderedPreservingRefs(messages, optimistic);
}

/**
 * Replaces an optimistic message (matched by clientMessageId or id) with its persisted server record.
 * Deduplicates if Realtime already delivered the persisted record earlier.
 */
export function markMessageSent(
  messages: ChatMessageItem[],
  clientMessageId: string,
  persisted: ChatMessageItem,
): ChatMessageItem[] {
  const normalized: ChatMessageItem = {
    ...persisted,
    deliveryState: "sent",
  };

  const persistedIdx = messages.findIndex((m) => m.id === normalized.id);
  const clientIdx = messages.findIndex(
    (m) => m.clientMessageId === clientMessageId && m.senderId === normalized.senderId,
  );

  if (persistedIdx !== -1 && clientIdx !== -1 && persistedIdx !== clientIdx) {
    const filtered = messages.filter((_, idx) => idx !== clientIdx);
    const targetIdx = filtered.findIndex((m) => m.id === normalized.id);
    if (targetIdx !== -1) {
      filtered[targetIdx] = normalized;
    }
    return filtered;
  }

  const targetIdx = persistedIdx !== -1 ? persistedIdx : clientIdx;
  if (targetIdx === -1) {
    return insertOrderedPreservingRefs(messages, normalized);
  }

  const existing = messages[targetIdx];
  if (
    existing &&
    existing.id === normalized.id &&
    existing.body === normalized.body &&
    existing.createdAt === normalized.createdAt &&
    existing.deliveryState === "sent"
  ) {
    return messages;
  }

  const next = [...messages];
  next[targetIdx] = normalized;
  return next;
}

/**
 * Marks an optimistic message as failed so the UI can show a retry control.
 */
export function markMessageFailed(
  messages: ChatMessageItem[],
  clientMessageId: string,
): ChatMessageItem[] {
  const idx = messages.findIndex((m) => m.clientMessageId === clientMessageId);
  if (idx === -1) {
    return messages;
  }
  const existing = messages[idx];
  if (!existing || existing.deliveryState === "sent" || existing.deliveryState === "failed") {
    return messages;
  }
  const next = [...messages];
  next[idx] = {
    ...existing,
    deliveryState: "failed",
  };
  return next;
}

/**
 * Merges a single Realtime INSERT message without duplicating optimistic entries
 * and without creating new object references for untouched history items.
 */
export function mergeRealtimeMessage(
  messages: ChatMessageItem[],
  incoming: ChatMessageItem,
): ChatMessageItem[] {
  const normalized: ChatMessageItem = {
    ...incoming,
    deliveryState: "sent",
  };

  const idx = findIndexByMessageIdentity(messages, {
    id: normalized.id,
    clientMessageId: normalized.clientMessageId,
    senderId: normalized.senderId,
  });

  if (idx === -1) {
    return insertOrderedPreservingRefs(messages, normalized);
  }

  const existing = messages[idx];
  if (!existing) {
    return messages;
  }

  if (
    existing.id === normalized.id &&
    existing.deliveryState === "sent" &&
    existing.body === normalized.body &&
    existing.createdAt === normalized.createdAt &&
    existing.senderName === normalized.senderName
  ) {
    return messages;
  }

  const next = [...messages];
  next[idx] = {
    ...normalized,
    senderName: normalized.senderName || existing.senderName,
  };
  return next;
}

/**
 * Prepends an older cursor page of messages while deduplicating against current state.
 */
export function prependOlderMessages(
  messages: ChatMessageItem[],
  olderPage: ReadonlyArray<ChatMessageItem>,
): ChatMessageItem[] {
  if (olderPage.length === 0) {
    return messages;
  }

  const seenIds = new Set(messages.map((m) => m.id));
  const seenClientKeys = new Set(messages.map((m) => `${m.senderId}:${m.clientMessageId}`));

  const additions: ChatMessageItem[] = [];
  for (const item of olderPage) {
    const clientKey = `${item.senderId}:${item.clientMessageId}`;
    if (seenIds.has(item.id) || seenClientKeys.has(clientKey)) {
      continue;
    }
    seenIds.add(item.id);
    seenClientKeys.add(clientKey);
    additions.push({ ...item, deliveryState: item.deliveryState ?? "sent" });
  }

  if (additions.length === 0) {
    return messages;
  }

  additions.sort(compareMessagesAsc);
  return [...additions, ...messages];
}

/**
 * Reconciles missed messages fetched on Realtime reconnect without duplicating optimistic or existing items.
 */
export function reconcileMissedMessages(
  messages: ChatMessageItem[],
  missed: ReadonlyArray<ChatMessageItem>,
): ChatMessageItem[] {
  if (missed.length === 0) {
    return messages;
  }
  let current = messages;
  for (const msg of missed) {
    current = mergeRealtimeMessage(current, msg);
  }
  return current;
}
