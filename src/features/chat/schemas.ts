import { z } from "zod";

export const sendContactRequestSchema = z.object({
  postId: z.string().uuid().optional(),
  recipientId: z.string().uuid("Người nhận không hợp lệ."),
  message: z
    .string()
    .trim()
    .min(4, "Lời nhắn làm quen phải có ít nhất 4 ký tự.")
    .max(400, "Lời nhắn làm quen tối đa 400 ký tự."),
});

export const respondContactRequestSchema = z.object({
  requestId: z.string().uuid("Yêu cầu liên hệ không hợp lệ."),
  accept: z.boolean(),
});

export const sendMessageSchema = z.object({
  conversationId: z.string().uuid("Phòng trò chuyện không hợp lệ."),
  clientMessageId: z.string().uuid("Mã định danh tin nhắn không hợp lệ."),
  body: z
    .string()
    .trim()
    .min(1, "Nội dung tin nhắn không được để trống.")
    .max(2000, "Tin nhắn tối đa 2000 ký tự."),
});

export const markConversationReadSchema = z.object({
  conversationId: z.string().uuid("Phòng trò chuyện không hợp lệ."),
});

export const cursorParamsSchema = z.object({
  conversationId: z.string().uuid("Phòng trò chuyện không hợp lệ."),
  beforeCreatedAt: z.string().datetime({ offset: true }).optional(),
  beforeId: z.string().uuid().optional(),
  limit: z.number().int().min(1).max(50).optional().default(30),
});

export type SendContactRequestInput = z.infer<typeof sendContactRequestSchema>;
export type RespondContactRequestInput = z.infer<typeof respondContactRequestSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type MarkConversationReadInput = z.infer<typeof markConversationReadSchema>;
