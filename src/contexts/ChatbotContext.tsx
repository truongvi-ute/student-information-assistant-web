import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/router";
import { ROUTES } from "@/routes/paths";
import { useAuth } from "@/contexts/AuthContext";
import { ApiClientError } from "@/lib/api/api-error";
import { chatbotService } from "@/services/chatbot.service";
import { generateClientMessageId } from "@/utils/client-message-id";
import type {
  AiCitationResponse,
  AiConversationResponse,
  AiMessageResponse,
  ChatbotConversation,
  ChatbotMessage,
} from "@/types/chatbot";

export type ChatbotAuthReason = "guest" | "non-student" | null;

export interface GuestSessionState {
  usedTurns: number;
  maxTurns: number;
  remainingTurns: number;
  isLoading: boolean;
}

const GUEST_CONVERSATION_ID = "guest-session";
const GUEST_STORAGE_KEY = "sia_guest_chat_session";
const GUEST_ACTIVITY_KEY = "sia_guest_chat_activity";
const GUEST_IDLE_MS = 20 * 60 * 1000;
const GUEST_SYNC_ERROR = "Không thể kiểm tra số lượt hỏi. Hệ thống sẽ tự thử lại.";
const DEFAULT_GUEST_MAX_TURNS = 3;

interface ChatbotContextType {
  conversations: ChatbotConversation[];
  activeConversation: ChatbotConversation | null;
  draft: string;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  canUseChatbot: boolean;
  isAuthLoading: boolean;
  authPromptReason: ChatbotAuthReason;
  guestSession: GuestSessionState;
  isLoadingConversations: boolean;
  conversationsError: string | null;
  refreshConversations: () => Promise<void>;
  isLoadingMessages: boolean;
  isLoadingOlderMessages: boolean;
  messagesError: string | null;
  loadOlderMessages: () => Promise<void>;
  isSending: boolean;
  sendError: string | null;
  clearSendError: () => void;
  activeCitations: AiCitationResponse[];
  selectedCitationMessageId: string | null;
  selectCitationsForMessage: (messageId: string) => void;
  selectConversation: (id: string) => Promise<void>;
  createConversation: () => void;
  sendQuestion: (question: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  setDraft: (value: string) => void;
  composerFocusNonce: number;
  getScrollPosition: (id: string) => number | undefined;
  saveScrollPosition: (id: string, position: number) => void;
  clearConversations: () => void;
}

const ChatbotContext = createContext<ChatbotContextType | undefined>(undefined);

function mapApiMessage(message: AiMessageResponse): ChatbotMessage {
  return {
    id: message.messageId,
    role: message.senderType === "AI" ? "assistant" : "user",
    content: message.content,
    citations: message.citations ?? [],
    sentAt: message.sentAt,
    replyToMessageId: message.replyToMessageId ?? null,
  };
}

function mapApiConversation(conv: AiConversationResponse): ChatbotConversation {
  return {
    id: conv.conversationId,
    title: conv.title,
    lastMessage: conv.lastMessage || "",
    lastMessageAt: conv.lastMessageAt,
    createdAt: conv.createdAt,
    messages: [],
    messagesLoaded: false,
    hasNext: false,
    page: 0,
    draft: "",
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.status === 0) {
    return "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.";
  }
  return fallback;
}

function readGuestActivity(): { startedAt: number; expiresAt: number } | null {
  try {
    const activity = JSON.parse(localStorage.getItem(GUEST_ACTIVITY_KEY) ?? "null");
    return Number.isFinite(activity?.startedAt) && Number.isFinite(activity?.expiresAt)
      ? activity
      : null;
  } catch {
    return null;
  }
}

function readGuestMessagesFromStorage(startedAt: number): ChatbotMessage[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(GUEST_STORAGE_KEY) ?? "null");
    if (stored?.startedAt !== startedAt || !Array.isArray(stored.messages)) return [];
    const parsed: unknown[] = stored.messages;
    return parsed.filter(
      (item): item is ChatbotMessage =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as ChatbotMessage).id === "string" &&
        ((item as ChatbotMessage).role === "user" ||
          (item as ChatbotMessage).role === "assistant") &&
        typeof (item as ChatbotMessage).content === "string" &&
        Array.isArray((item as ChatbotMessage).citations)
    );
  } catch {
    return [];
  }
}

function writeGuestMessagesToStorage(messages: ChatbotMessage[], startedAt: number): void {
  try {
    // Các tab chỉ chia sẻ mốc phiên, nội dung hỏi đáp nằm riêng trong từng tab.
    localStorage.setItem(GUEST_ACTIVITY_KEY, JSON.stringify({
      startedAt,
      expiresAt: Date.now() + GUEST_IDLE_MS,
    }));
    sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ startedAt, messages }));
  } catch {
    // Vẫn cho phép hỏi đáp khi trình duyệt chặn lưu trữ.
  }
}

function clearGuestMessagesStorage(): void {
  try {
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Trình duyệt có thể chặn lưu trữ.
  }
}

function buildGuestConversation(
  messages: ChatbotMessage[],
  draft = ""
): ChatbotConversation {
  const lastMessage = messages[messages.length - 1];
  const firstMessage = messages[0];
  return {
    id: GUEST_CONVERSATION_ID,
    title: "Phiên hỏi đáp khách",
    lastMessage: lastMessage?.content ?? "",
    lastMessageAt: lastMessage?.sentAt ?? null,
    createdAt: firstMessage?.sentAt ?? "",
    messages,
    messagesLoaded: true,
    hasNext: false,
    page: 0,
    draft,
  };
}

export function ChatbotProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isStudent = isAuthenticated && user?.role?.toUpperCase() === "STUDENT";
  const isGuest = !isAuthLoading && !isAuthenticated;
  const authPromptReason: ChatbotAuthReason = isAuthLoading
    ? null
    : !isAuthenticated
      ? "guest"
      : !isStudent
        ? "non-student"
        : null;
  const sessionKey = isAuthLoading
    ? "loading"
    : isStudent
      ? user?.id || "student"
      : isGuest
        ? "guest"
        : `non-student-${user?.id || "other"}`;

  return (
    <ChatbotProviderInner
      key={sessionKey}
      isStudent={isStudent}
      isGuest={isGuest}
      isAuthenticated={isAuthenticated}
      isAuthLoading={isAuthLoading}
      authPromptReason={authPromptReason}
    >
      {children}
    </ChatbotProviderInner>
  );
}

interface ChatbotProviderInnerProps {
  children: ReactNode;
  isStudent: boolean;
  isGuest: boolean;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  authPromptReason: ChatbotAuthReason;
}

function ChatbotProviderInner({
  children,
  isStudent,
  isGuest,
  isAuthenticated,
  isAuthLoading,
  authPromptReason,
}: ChatbotProviderInnerProps) {
  const isChatbotPage = useRouter().pathname === ROUTES.PUBLIC.CHATBOT;
  const [conversations, setConversations] = useState<ChatbotConversation[]>(() =>
    isGuest ? [buildGuestConversation([])] : []
  );
  const [activeId, setActiveId] = useState<string | null>(() =>
    isGuest ? GUEST_CONVERSATION_ID : null
  );
  const [guestSession, setGuestSession] = useState<GuestSessionState>(() => ({
    usedTurns: 0,
    maxTurns: DEFAULT_GUEST_MAX_TURNS,
    remainingTurns: DEFAULT_GUEST_MAX_TURNS,
    isLoading: isGuest,
  }));
  const [newConversationDraft, setNewConversationDraft] = useState<{
    text: string;
    conversation?: ChatbotConversation;
    error?: string;
  }>({ text: "" });
  const [searchTerm, setSearchTerm] = useState("");

  const [isLoadingConversations, setIsLoadingConversations] = useState(isStudent && !isAuthLoading);
  const [conversationsError, setConversationsError] = useState<string | null>(null);

  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingOlderMessages, setIsLoadingOlderMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [selectedCitationMessageId, setSelectedCitationMessageId] = useState<string | null>(null);
  const [composerFocusNonce, setComposerFocusNonce] = useState(0);

  const guestStartedAt = useRef<number | null>(null);
  const scrollPositions = useRef<Record<string, number>>({});
  const activeIdRef = useRef<string | null>(isGuest ? GUEST_CONVERSATION_ID : null);

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      clearGuestMessagesStorage();
    }
  }, [isAuthLoading, isAuthenticated]);

  useEffect(() => {
    if (!isGuest || !isChatbotPage || isSending) return;

    let requestId = 0;
    let timer: ReturnType<typeof setTimeout>;
    const syncSession = async () => {
      clearTimeout(timer);
      const id = ++requestId;
      try {
        const session = await chatbotService.getGuestSession();
        if (id !== requestId) return;

        const activity = readGuestActivity();
        const startedAt = session.active ? activity?.startedAt ?? guestStartedAt.current : null;
        if (!session.active || startedAt !== guestStartedAt.current) {
          const messages = startedAt ? readGuestMessagesFromStorage(startedAt) : [];
          if (!messages.length) clearGuestMessagesStorage();
          guestStartedAt.current = startedAt;
          setConversations(([current]) => [buildGuestConversation(messages, current?.draft)]);
          setSelectedCitationMessageId(null);
        }
        setGuestSession({ ...session, isLoading: false });
        setSendError((prev) => session.remainingTurns === 0 || prev === GUEST_SYNC_ERROR ? null : prev);
        if (session.active) {
          const delay = (activity?.expiresAt ?? 0) - Date.now();
          timer = setTimeout(syncSession, delay > 0 ? delay : 30_000);
        }
      } catch {
        if (id !== requestId) return;
        setGuestSession((prev) => ({ ...prev, isLoading: false }));
        setSendError((prev) => prev ?? GUEST_SYNC_ERROR);
        timer = setTimeout(syncSession, 30_000);
      }
    };

    const onVisible = () => {
      if (!document.hidden) void syncSession();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === GUEST_ACTIVITY_KEY) void syncSession();
    };
    void syncSession();
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      requestId++;
      clearTimeout(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, [isGuest, isChatbotPage, isSending]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const getScrollPosition = useCallback((id: string) => scrollPositions.current[id], []);
  const saveScrollPosition = useCallback((id: string, position: number) => {
    scrollPositions.current[id] = position;
  }, []);

  const clearConversations = useCallback(() => {
    setConversations([]);
    setIsLoadingMessages(false);
    setActiveId(null);
    activeIdRef.current = null;
    setNewConversationDraft({ text: "" });
    setSearchTerm("");
    setConversationsError(null);
    setMessagesError(null);
    setSendError(null);
    setSelectedCitationMessageId(null);
    scrollPositions.current = {};
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!isStudent) return;

    setIsLoadingConversations(true);
    setConversationsError(null);
    try {
      const data = await chatbotService.getConversations();
      setConversations((current) => {
        const currentById = new Map(current.map((item) => [item.id, item]));
        return data.map((item) => {
          const existing = currentById.get(item.conversationId);
          if (!existing) {
            return mapApiConversation(item);
          }
          return {
            ...existing,
            title: item.title,
            lastMessage: item.lastMessage || "",
            lastMessageAt: item.lastMessageAt,
          };
        });
      });
    } catch (error: unknown) {
      setConversationsError(getErrorMessage(error, "Không thể tải danh sách hội thoại AI."));
    } finally {
      setIsLoadingConversations(false);
    }
  }, [isStudent]);

  useEffect(() => {
    if (isAuthLoading || !isStudent) return;

    let cancelled = false;
    chatbotService
      .getConversations()
      .then((data) => {
        if (!cancelled) {
          setConversations(data.map(mapApiConversation));
          setConversationsError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setConversationsError(getErrorMessage(error, "Không thể tải danh sách hội thoại AI."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingConversations(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, isStudent]);

  const activeConversation = useMemo(
    () => activeId
      ? conversations.find((item) => item.id === activeId) ?? null
      : newConversationDraft.conversation ?? null,
    [conversations, activeId, newConversationDraft.conversation]
  );

  const draft = activeId ? activeConversation?.draft ?? "" : newConversationDraft.text;

  const activeCitations = useMemo(() => {
    if (!activeConversation) return [];
    const messages = activeConversation.messages;
    if (selectedCitationMessageId) {
      const matched = messages.find((msg) => msg.id === selectedCitationMessageId);
      if (matched) return matched.citations;
    }
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant" && messages[i].citations.length > 0) {
        return messages[i].citations;
      }
    }
    return [];
  }, [activeConversation, selectedCitationMessageId]);

  const selectConversation = useCallback(
    async (id: string) => {
      setActiveId(id);
      activeIdRef.current = id;
      setIsLoadingMessages(false);
      setIsLoadingOlderMessages(false);
      setSendError(null);
      setMessagesError(null);
      setSelectedCitationMessageId(null);

      const target = conversations.find((item) => item.id === id);
      if (!target || target.messagesLoaded || !isStudent) {
        return;
      }

      setIsLoadingMessages(true);
      try {
        const history = await chatbotService.getMessages(id, 0, 30);
        const mappedMessages = history.messages.map(mapApiMessage);
        setConversations((current) =>
          current.map((item) =>
            item.id === id && !item.messagesLoaded
              ? {
                ...item,
                messages: mappedMessages,
                messagesLoaded: true,
                hasNext: history.hasNext,
                page: 0,
              }
              : item
          )
        );
      } catch (error: unknown) {
        if (activeIdRef.current === id) {
          setMessagesError(getErrorMessage(error, "Không thể tải lịch sử tin nhắn."));
        }
      } finally {
        if (activeIdRef.current === id) {
          setIsLoadingMessages(false);
        }
      }
    },
    [conversations, isStudent]
  );

  const loadOlderMessages = useCallback(async () => {
    if (!activeId || !isStudent || isLoadingOlderMessages) return;
    const targetId = activeId;
    const currentConv = conversations.find((item) => item.id === targetId);
    if (!currentConv || !currentConv.hasNext) return;

    const nextPage = currentConv.page + 1;
    setIsLoadingOlderMessages(true);
    setMessagesError(null);
    try {
      const history = await chatbotService.getMessages(targetId, nextPage, 30);
      const olderMessages = history.messages.map(mapApiMessage);
      setConversations((current) =>
        current.map((item) => {
          if (item.id !== targetId) return item;
          const existingIds = new Set(item.messages.map((m) => m.id));
          const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m.id));
          return {
            ...item,
            messages: [...uniqueOlder, ...item.messages],
            hasNext: history.hasNext,
            page: nextPage,
          };
        })
      );
    } catch (error: unknown) {
      if (activeIdRef.current === targetId) {
        setMessagesError(getErrorMessage(error, "Không thể tải thêm tin nhắn cũ."));
      }
    } finally {
      if (activeIdRef.current === targetId) {
        setIsLoadingOlderMessages(false);
      }
    }
  }, [activeId, conversations, isStudent, isLoadingOlderMessages]);

  const createConversation = useCallback(() => {
    if (isSending) return;
    const wasAlreadyNew = activeIdRef.current === null;
    setActiveId(null);
    activeIdRef.current = null;
    setIsLoadingMessages(false);
    setIsLoadingOlderMessages(false);
    setSendError(null);
    setMessagesError(null);
    setSelectedCitationMessageId(null);
    if (!wasAlreadyNew) {
      setSearchTerm("");
    }
    setComposerFocusNonce((n) => n + 1);
  }, [isSending]);

  const setDraft = useCallback(
    (value: string) => {
      if (!activeId) {
        setNewConversationDraft((current) => ({ ...current, text: value }));
        return;
      }
      setConversations((current) =>
        current.map((item) => (item.id === activeId ? { ...item, draft: value } : item))
      );
    },
    [activeId]
  );

  const canUseChatbot =
    (isStudent && !isLoadingConversations) ||
    (isGuest && !guestSession.isLoading && guestSession.remainingTurns > 0);

  const sendQuestion = useCallback(
    async (question: string) => {
      const content = question.trim();
      if (!content || !canUseChatbot || isLoadingMessages || isSending) return;

      if (isGuest) {
        setIsSending(true);
        setSendError(null);
        const messages = activeConversation?.messages ?? [];
        const pending: ChatbotMessage = {
          id: `pending-${generateClientMessageId()}`,
          role: "user",
          content,
          citations: [],
          isPending: true,
        };
        setConversations([buildGuestConversation([...messages, pending])]);

        try {
          const turn = await chatbotService.askGuestQuestion({ question: content });
          const studentMsg = mapApiMessage(turn.studentMessage);
          const aiMsg = mapApiMessage(turn.aiMessage);
          const startedAt = turn.usedTurns === 1
            ? Date.now()
            : readGuestActivity()?.startedAt ?? guestStartedAt.current ?? Date.now();
          const previous = turn.usedTurns > 1 && startedAt === guestStartedAt.current ? messages : [];
          const nextMessages = [...previous, studentMsg, aiMsg];
          guestStartedAt.current = startedAt;
          writeGuestMessagesToStorage(nextMessages, startedAt);
          setConversations([buildGuestConversation(nextMessages)]);
          setGuestSession({
            usedTurns: turn.usedTurns,
            maxTurns: turn.maxTurns,
            remainingTurns: turn.remainingTurns,
            isLoading: false,
          });
          setSelectedCitationMessageId(aiMsg.id);
        } catch (error: unknown) {
          setConversations([buildGuestConversation(messages, content)]);
          if (error instanceof ApiClientError && error.status === 429) {
            setGuestSession((prev) => ({ ...prev, usedTurns: prev.maxTurns, remainingTurns: 0 }));
          } else {
            setSendError(error instanceof ApiClientError && error.status === 409
              ? "Phiên hỏi đáp vừa thay đổi hoặc đang xử lý câu hỏi khác. Vui lòng thử lại."
              : getErrorMessage(error, "Chatbot chưa thể trả lời. Vui lòng thử lại."));
          }
        } finally {
          setIsSending(false);
        }
        return;
      }

      setIsSending(true);
      setSendError(null);

      try {
        const target = activeConversation ?? mapApiConversation(await chatbotService.createConversation());
        const targetId = target.id;
        const tempMessageId = `pending-${generateClientMessageId()}`;
        const optimisticUserMessage: ChatbotMessage = {
          id: tempMessageId,
          role: "user",
          content,
          citations: [],
          isPending: true,
        };

        if (!activeId) {
          // Chỉ đưa hội thoại vào lịch sử khi có câu trả lời đầu tiên.
          setNewConversationDraft({
            text: "",
            conversation: { ...target, messages: [optimisticUserMessage] },
          });
        } else {
          setConversations((current) =>
            current.map((item) =>
              item.id === targetId
                ? { ...item, draft: "", messages: [...item.messages, optimisticUserMessage] }
                : item
            )
          );
        }

        try {
          const turn = await chatbotService.askQuestion(targetId, { question: content });
          const studentMsg = mapApiMessage(turn.studentMessage);
          const aiMsg = mapApiMessage(turn.aiMessage);

          setConversations((current) => {
            const existing = activeId ? current.find((item) => item.id === targetId) : target;
            if (!existing) return current;

            const updated: ChatbotConversation = {
              ...existing,
              title: turn.title || existing.title,
              lastMessage: aiMsg.content,
              lastMessageAt: aiMsg.sentAt ?? existing.lastMessageAt,
              messagesLoaded: true,
              messages: [
                ...existing.messages.filter((m) => m.id !== tempMessageId),
                studentMsg,
                aiMsg,
              ],
            };
            return [updated, ...current.filter((item) => item.id !== targetId)];
          });
          if (!activeId) {
            setNewConversationDraft({ text: "" });
            if (!activeIdRef.current) {
              setActiveId(targetId);
              activeIdRef.current = targetId;
            }
          }
          if (activeIdRef.current === targetId) {
            setSelectedCitationMessageId(aiMsg.id);
          }
        } catch (askError: unknown) {
          const error = getErrorMessage(askError, "Chatbot chưa thể trả lời. Vui lòng thử lại.");
          if (!activeId) {
            setNewConversationDraft({ text: content, conversation: target, error });
            return;
          }
          setConversations((current) =>
            current.map((item) =>
              item.id === targetId
                ? {
                  ...item,
                  draft: content,
                  messages: item.messages.filter((m) => m.id !== tempMessageId),
                }
                : item
            )
          );
          if (activeIdRef.current === targetId) {
            setSendError(error);
          }
        }
      } catch (createError: unknown) {
        setNewConversationDraft({
          text: content,
          error: getErrorMessage(createError, "Không thể khởi tạo cuộc hội thoại AI."),
        });
      } finally {
        setIsSending(false);
      }
    },
    [
      activeId,
      activeConversation,
      canUseChatbot,
      isGuest,
      isLoadingMessages,
      isSending,
    ]
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      if (!isStudent) return;
      await chatbotService.deleteConversation(id);
      setConversations((current) => current.filter((item) => item.id !== id));
      delete scrollPositions.current[id];
      if (activeIdRef.current === id) {
        createConversation();
      }
    },
    [createConversation, isStudent]
  );

  const selectCitationsForMessage = useCallback((messageId: string) => {
    setSelectedCitationMessageId(messageId);
  }, []);

  const clearSendError = useCallback(() => {
    if (!activeId) {
      setNewConversationDraft((current) => ({ ...current, error: undefined }));
    }
    setSendError(null);
  }, [activeId]);

  return (
    <ChatbotContext.Provider
      value={{
        conversations,
        activeConversation,
        draft,
        searchTerm,
        setSearchTerm,
        canUseChatbot,
        isAuthLoading,
        authPromptReason,
        guestSession,
        isLoadingConversations,
        conversationsError,
        refreshConversations,
        isLoadingMessages,
        isLoadingOlderMessages,
        messagesError,
        loadOlderMessages,
        isSending,
        sendError: activeId ? sendError : newConversationDraft.error ?? null,
        clearSendError,
        activeCitations,
        selectedCitationMessageId,
        selectCitationsForMessage,
        selectConversation,
        createConversation,
        sendQuestion,
        deleteConversation,
        setDraft,
        composerFocusNonce,
        getScrollPosition,
        saveScrollPosition,
        clearConversations,
      }}
    >
      {children}
    </ChatbotContext.Provider>
  );
}

export function useChatbot() {
  const context = useContext(ChatbotContext);
  if (!context) {
    throw new Error("useChatbot phải được sử dụng bên trong ChatbotProvider");
  }
  return context;
}
