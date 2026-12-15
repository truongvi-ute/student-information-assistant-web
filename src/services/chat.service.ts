import { apiClient } from "@/lib/api/api-client";
import type {
  ChatContact,
  ChatConversationItem,
  ChatDepartment,
  ChatHistoryResponse,
  ChatMessageResponse,
  ConversationClearedEvent,
  ForwardAiMessageRequest,
  MarkChatReadRequest,
  MarkChatReadResponse,
} from "@/types/chat";

export const chatService = {
  getHistory(contactId: string, page = 0): Promise<ChatHistoryResponse> {
    const query = new URLSearchParams({ contactId, page: String(page), size: "30" });
    return apiClient.get<ChatHistoryResponse>(`/chat/messages?${query}`);
  },

  getContacts(): Promise<ChatContact[]> {
    return apiClient.get<ChatContact[]>("/chat/contacts");
  },

  getConversations(): Promise<ChatConversationItem[]> {
    return apiClient.get<ChatConversationItem[]>("/chat/conversations");
  },

  clearConversation(conversationId: string, expectedClearedAt?: string | null) {
    const query = expectedClearedAt ? `?expectedClearedAt=${encodeURIComponent(expectedClearedAt)}` : "";
    return apiClient.delete<ConversationClearedEvent>(
      `/chat/conversations/${encodeURIComponent(conversationId)}/for-me${query}`,
    );
  },

  markConversationRead(payload: MarkChatReadRequest): Promise<MarkChatReadResponse> {
    return apiClient.post<MarkChatReadResponse>("/chat/conversations/read", payload);
  },

  getDepartments(): Promise<ChatDepartment[]> {
    return apiClient.get<ChatDepartment[]>("/chat/departments");
  },

  hideMessageForMe(messageId: string): Promise<void> {
    return apiClient.delete<void>(`/chat/messages/${encodeURIComponent(messageId)}/for-me`);
  },

  recallMessage(messageId: string): Promise<void> {
    return apiClient.post<void>(`/chat/messages/${encodeURIComponent(messageId)}/recall`);
  },

  forwardAiMessage(payload: ForwardAiMessageRequest): Promise<ChatMessageResponse | void> {
    return apiClient.post<ChatMessageResponse | void>("/chat/forwards", payload);
  },
};
