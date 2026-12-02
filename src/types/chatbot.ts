export type AiSenderType = "STUDENT" | "ADVISOR" | "AI" | "GUEST";

export interface AiCitationResponse {
  documentId: string | null;
  sourceTitle: string;
  pageNumber: number | null;
  chunkReference: string | null;
  quotedContent: string;
  relevanceScore: number | null;
  charStart?: number | null;
  charEnd?: number | null;
  originalFilename?: string | null;
}

export interface AiMessageResponse {
  messageId: string;
  senderType: AiSenderType;
  content: string;
  citations: AiCitationResponse[];
  sentAt: string;
  replyToMessageId?: string | null;
}

export interface AiConversationResponse {
  conversationId: string;
  title: string;
  scopeMajorId: string | null;
  lastMessage: string;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface AiChatbotHistoryResponse {
  messages: AiMessageResponse[];
  hasNext: boolean;
}

export interface AiChatbotTurnResponse {
  conversationId: string;
  title: string;
  studentMessage: AiMessageResponse;
  aiMessage: AiMessageResponse;
}

export interface GuestChatSessionResponse {
  active: boolean;
  usedTurns: number;
  maxTurns: number;
  remainingTurns: number;
}

export interface GuestChatTurnResponse {
  studentMessage: AiMessageResponse;
  aiMessage: AiMessageResponse;
  usedTurns: number;
  maxTurns: number;
  remainingTurns: number;
}

export interface CreateAiConversationRequest {
  title?: string;
  scopeMajorId?: string;
}

export interface SendAiMessageRequest {
  question: string;
  topK?: number;
}

export interface ChatbotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: AiCitationResponse[];
  sentAt?: string;
  isPending?: boolean;
  replyToMessageId?: string | null;
}

export interface ChatbotConversation {
  id: string;
  title: string;
  lastMessage: string;
  lastMessageAt: string | null;
  createdAt: string;
  messages: ChatbotMessage[];
  messagesLoaded: boolean;
  hasNext: boolean;
  page: number;
  draft: string;
}
