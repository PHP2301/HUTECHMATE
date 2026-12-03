import { describe, expect, it } from "vitest";
import { sendContactRequestSchema, sendMessageSchema } from "@/features/chat/schemas";
import {
  enqueueOptimisticMessage,
  markMessageFailed,
  markMessageSent,
  mergeRealtimeMessage,
  prependOlderMessages,
  reconcileMissedMessages,
} from "@/features/chat/state";
import type { ChatMessageItem } from "@/types/domain";

const CONV_ID = "11111111-1111-4111-8111-111111111111";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USER_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const CLIENT_ID_1 = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const CLIENT_ID_2 = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";

describe("Chat Schemas", () => {
  it("validates UUID clientMessageId and max 2000 char body", () => {
    expect(
      sendMessageSchema.safeParse({
        conversationId: CONV_ID,
        clientMessageId: CLIENT_ID_1,
        body: "Xin chào nhóm",
      }).success,
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        conversationId: CONV_ID,
        clientMessageId: "not-a-uuid",
        body: "Hello",
      }).success,
    ).toBe(false);

    expect(
      sendMessageSchema.safeParse({
        conversationId: CONV_ID,
        clientMessageId: CLIENT_ID_1,
        body: "a".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("validates sendContactRequest intro message length (4..400)", () => {
    expect(
      sendContactRequestSchema.safeParse({
        recipientId: USER_B,
        message: "Chào bạn, cùng làm đồ án nhé",
      }).success,
    ).toBe(true);

    expect(
      sendContactRequestSchema.safeParse({
        recipientId: USER_B,
        message: "Hi",
      }).success,
    ).toBe(false);
  });
});

describe("Chat Optimistic State & Deduplication", () => {
  it("enqueues optimistic message idempotently and allows retry from failed", () => {
    const initial: ChatMessageItem[] = [];
    const afterFirst = enqueueOptimisticMessage(initial, {
      conversationId: CONV_ID,
      senderId: USER_A,
      senderName: "Sinh viên A",
      clientMessageId: CLIENT_ID_1,
      body: "Tin nhắn thử nghiệm",
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    expect(afterFirst).toHaveLength(1);
    expect(afterFirst[0]?.deliveryState).toBe("sending");

    // Calling enqueue again with same clientMessageId while sending does not duplicate
    const afterDuplicate = enqueueOptimisticMessage(afterFirst, {
      conversationId: CONV_ID,
      senderId: USER_A,
      senderName: "Sinh viên A",
      clientMessageId: CLIENT_ID_1,
      body: "Tin nhắn thử nghiệm",
    });
    expect(afterDuplicate).toBe(afterFirst);

    // Mark failed -> then retry re-enqueues in place without duplicating
    const failed = markMessageFailed(afterFirst, CLIENT_ID_1);
    expect(failed[0]?.deliveryState).toBe("failed");

    const retried = enqueueOptimisticMessage(failed, {
      conversationId: CONV_ID,
      senderId: USER_A,
      senderName: "Sinh viên A",
      clientMessageId: CLIENT_ID_1,
      body: "Tin nhắn thử nghiệm",
    });
    expect(retried).toHaveLength(1);
    expect(retried[0]?.deliveryState).toBe("sending");
  });

  it("deduplicates when Realtime delivers message before or after markMessageSent", () => {
    const historyItem: ChatMessageItem = {
      id: "00000000-0000-4000-8000-000000000001",
      conversationId: CONV_ID,
      senderId: USER_B,
      senderName: "Sinh viên B",
      clientMessageId: CLIENT_ID_2,
      body: "Tin nhắn cũ",
      createdAt: "2026-12-03T09:59:00.000Z",
      deliveryState: "sent",
    };

    const optimistic = enqueueOptimisticMessage([historyItem], {
      conversationId: CONV_ID,
      senderId: USER_A,
      senderName: "Sinh viên A",
      clientMessageId: CLIENT_ID_1,
      body: "Tin mới",
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    const serverRow: ChatMessageItem = {
      id: "00000000-0000-4000-8000-000000000002",
      conversationId: CONV_ID,
      senderId: USER_A,
      senderName: "Sinh viên A",
      clientMessageId: CLIENT_ID_1,
      body: "Tin mới",
      createdAt: "2026-12-03T10:00:01.000Z",
      deliveryState: "sent",
    };

    const afterRealtime = mergeRealtimeMessage(optimistic, serverRow);
    expect(afterRealtime).toHaveLength(2);
    // Preserves object reference for untouched history item
    expect(afterRealtime[0]).toBe(historyItem);
    expect(afterRealtime[1]?.id).toBe(serverRow.id);
    expect(afterRealtime[1]?.deliveryState).toBe("sent");

    // Duplicate Realtime or markMessageSent does not duplicate or re-create references
    const afterSecondMerge = mergeRealtimeMessage(afterRealtime, serverRow);
    expect(afterSecondMerge).toBe(afterRealtime);

    const afterMarkSent = markMessageSent(afterRealtime, CLIENT_ID_1, serverRow);
    expect(afterMarkSent).toBe(afterRealtime);
  });

  it("prepends older cursor pages and reconciles missed messages on reconnect without duplicates", () => {
    const current: ChatMessageItem[] = [
      {
        id: "00000000-0000-4000-8000-000000000002",
        conversationId: CONV_ID,
        senderId: USER_A,
        senderName: "A",
        clientMessageId: CLIENT_ID_1,
        body: "Msg 2",
        createdAt: "2026-12-03T10:01:00.000Z",
        deliveryState: "sent",
      },
    ];

    const older: ChatMessageItem[] = [
      {
        id: "00000000-0000-4000-8000-000000000001",
        conversationId: CONV_ID,
        senderId: USER_B,
        senderName: "B",
        clientMessageId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc9",
        body: "Msg 1",
        createdAt: "2026-12-03T10:00:00.000Z",
        deliveryState: "sent",
      },
      // Overlap with existing item must be deduplicated
      current[0]!,
    ];

    const withOlder = prependOlderMessages(current, older);
    expect(withOlder.map((m) => m.body)).toEqual(["Msg 1", "Msg 2"]);

    const missed: ChatMessageItem[] = [
      current[0]!,
      {
        id: "00000000-0000-4000-8000-000000000003",
        conversationId: CONV_ID,
        senderId: USER_B,
        senderName: "B",
        clientMessageId: CLIENT_ID_2,
        body: "Msg 3 (missed)",
        createdAt: "2026-12-03T10:02:00.000Z",
        deliveryState: "sent",
      },
    ];

    const reconciled = reconcileMissedMessages(withOlder, missed);
    expect(reconciled.map((m) => m.body)).toEqual(["Msg 1", "Msg 2", "Msg 3 (missed)"]);
  });
});
