import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { IncomingChatToastData } from "@/components/chat/ChatIncomingToast";
import { useChatConversations } from "@/hooks/useChatConversations";
import { isAfterClear } from "@/hooks/chat-history-sync";
import { ChatSocketService } from "@/services/chat-socket.service";
import type {
  ChatConnectionStatus,
  ChatContact,
  ChatConversationItem,
  ChatErrorEvent,
  ChatMessageChangeEvent,
  ChatMessageEvent,
  ChatReadReceiptEvent,
  ChatSocketHandlers,
  ConversationClearedEvent,
  SendChatMessageRequest,
} from "@/types/chat";
import { authStorage } from "@/utils/auth-storage";

const INCOMING_TOAST_DURATION_MS = 4500;

export type ChatViewSocketListener = {
  onNotification?: () => void;
  onMessage?: (message: ChatMessageEvent) => void;
  onReadReceipt?: (receipt: ChatReadReceiptEvent) => void;
  onMessageChange?: (event: ChatMessageChangeEvent) => void;
  onConversationCleared?: (event: ConversationClearedEvent) => void;
  onServerError?: (errorEvent: ChatErrorEvent) => void;
  onConnectionChange?: (
    connected: boolean,
    info?: { isReconnect: boolean; permanent?: boolean },
  ) => void;
};

interface ConsultationProviderProps {
  children: ReactNode;
  enabled?: boolean;
  currentUserId?: string;
  currentUserRole?: string;
  isChatPageActive?: boolean;
}

interface ConsultationContextType {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  selectedContact: ChatContact | null;
  setSelectedContact: Dispatch<SetStateAction<ChatContact | null>>;
  isAdvisorDialogOpen: boolean;
  setIsAdvisorDialogOpen: Dispatch<SetStateAction<boolean>>;
  conversations: ReturnType<typeof useChatConversations>["conversations"];
  avatarRevision: number;
  totalUnreadCount: number;
  isConversationsLoading: boolean;
  conversationsError: string | null;
  connectionStatus: ChatConnectionStatus;
  socketError: string | null;
  isTabVisible: boolean;
  incomingToast: IncomingChatToastData | null;
  dismissIncomingToast: () => void;
  isDockOpen: boolean;
  hasOpenedDockOnce: boolean;
  dockView: "list" | "thread";
  setDockView: Dispatch<SetStateAction<"list" | "thread">>;
  openConsultationDock: (preferredView?: "list" | "thread") => void;
  closeConsultationDock: () => void;
  toggleConsultationDock: () => void;
  draftByPartner: Record<string, string>;
  setDraftForPartner: (partnerId: string, text: string) => void;
  refreshConversations: ReturnType<typeof useChatConversations>["refreshConversations"];
  updateOnNewMessage: ReturnType<typeof useChatConversations>["updateOnNewMessage"];
  applyReadReceipt: ReturnType<typeof useChatConversations>["applyReadReceipt"];
  markLocalConversationRead: ReturnType<typeof useChatConversations>["markLocalConversationRead"];
  sendSocketMessage: (message: SendChatMessageRequest) => boolean;
  reconnectSocket: () => void;
  subscribeSocketEvents: (listener: ChatViewSocketListener) => () => void;
  removedMessageIds: Set<string>;
  clearedAtByPartner: Map<string, string>;
  handleConversationCleared: (event: ConversationClearedEvent) => void;
  handleSelectConversation: (item: ChatConversationItem) => void;
  handleSelectAdvisorFromDialog: (advisor: ChatContact) => void;
  openConversationByPartner: (
    partnerId: string,
    fallbackName?: string,
    fallbackRole?: "ADVISOR" | "STUDENT",
  ) => void;
}

const ConsultationContext = createContext<ConsultationContextType | undefined>(undefined);

function subscribeToVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback);
  window.addEventListener("focus", callback);
  return () => {
    document.removeEventListener("visibilitychange", callback);
    window.removeEventListener("focus", callback);
  };
}

function getVisibilitySnapshot() {
  return document.visibilityState === "visible";
}

export function ConsultationProvider({
  children,
  enabled = true,
  currentUserId = "",
  currentUserRole,
  isChatPageActive = false,
}: ConsultationProviderProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedContact, setSelectedContact] = useState<ChatContact | null>(null);
  const [isAdvisorDialogOpen, setIsAdvisorDialogOpen] = useState(false);
  const [isDockOpen, setIsDockOpen] = useState(false);
  const [hasOpenedDockOnce, setHasOpenedDockOnce] = useState(false);
  const [dockView, setDockView] = useState<"list" | "thread">("list");
  const [draftByPartner, setDraftByPartner] = useState<Record<string, string>>({});
  const [rawConnectionStatus, setRawConnectionStatus] = useState<ChatConnectionStatus>(() =>
    typeof window !== "undefined" && authStorage.getToken() ? "connecting" : "disconnected",
  );
  const [socketError, setSocketError] = useState<string | null>(null);
  const [incomingToast, setIncomingToast] = useState<IncomingChatToastData | null>(null);
  const [removedMessageIds] = useState(() => new Set<string>());

  const isTabVisible = useSyncExternalStore(
    subscribeToVisibility,
    getVisibilitySnapshot,
    () => true,
  );

  const subscribersRef = useRef<Set<ChatViewSocketListener>>(new Set());
  const selectedContactRef = useRef<ChatContact | null>(selectedContact);

  const onConversationCleared = useCallback((event: ConversationClearedEvent) => {
    setIncomingToast((prev) => prev?.partnerId === event.partnerId &&
      !isAfterClear(prev.createdAt, event.clearedAt) ? null : prev);
    subscribersRef.current.forEach((listener) => listener.onConversationCleared?.(event));
    if (selectedContactRef.current?.accountId === event.partnerId) {
      selectedContactRef.current = null;
      setSelectedContact(null);
      setDockView("list");
    }
  }, []);

  const {
    conversations,
    avatarRevision,
    isLoading: isConversationsLoading,
    error: conversationsError,
    refreshConversations,
    updateOnNewMessage,
    applyReadReceipt,
    markLocalConversationRead,
    clearedAtByPartner,
    applyClear: handleConversationCleared,
  } = useChatConversations(enabled && currentUserRole !== "ADMIN", onConversationCleared);

  const socketRef = useRef<ChatSocketService | null>(null);
  const conversationsRef = useRef<ChatConversationItem[]>(conversations);
  const currentUserIdRef = useRef(currentUserId);
  const currentUserRoleRef = useRef(currentUserRole);
  const isConsultationVisible = isChatPageActive || (isDockOpen && dockView === "thread");
  const isConsultationVisibleRef = useRef(isConsultationVisible);
  const isTabVisibleRef = useRef(isTabVisible);
  const incomingToastRef = useRef<IncomingChatToastData | null>(incomingToast);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    conversationsRef.current = conversations;
    selectedContactRef.current = selectedContact;
    currentUserIdRef.current = currentUserId;
    currentUserRoleRef.current = currentUserRole;
    isConsultationVisibleRef.current = isConsultationVisible;
    isTabVisibleRef.current = isTabVisible;
    incomingToastRef.current = incomingToast;
  });

  const dismissIncomingToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setIncomingToast(null);
  }, []);

  const openConsultationDock = useCallback(
    (preferredView?: "list" | "thread") => {
      dismissIncomingToast();
      setHasOpenedDockOnce(true);
      setDockView(preferredView ?? (selectedContactRef.current ? "thread" : "list"));
      setIsDockOpen(true);
    },
    [dismissIncomingToast],
  );

  const closeConsultationDock = useCallback(() => {
    setIsDockOpen(false);
  }, []);

  const toggleConsultationDock = useCallback(() => {
    setIsDockOpen((prev) => {
      const next = !prev;
      if (next) {
        dismissIncomingToast();
        setHasOpenedDockOnce(true);
        setDockView(selectedContactRef.current ? "thread" : "list");
      }
      return next;
    });
  }, [dismissIncomingToast]);

  const setDraftForPartner = useCallback((partnerId: string, text: string) => {
    if (!partnerId) return;
    setDraftByPartner((prev) => {
      if ((prev[partnerId] ?? "") === text) return prev;
      return { ...prev, [partnerId]: text };
    });
  }, []);

  const buildSocketHandlers = useCallback((): ChatSocketHandlers => {
    return {
      onNotification: () => {
        subscribersRef.current.forEach((listener) => listener.onNotification?.());
      },
      onConversationCleared: handleConversationCleared,
      onMessage: (incoming) => {
        if (incoming.type && incoming.type !== "CHAT") return;
        if (removedMessageIds.has(incoming.messageId)) return;

        const uid = currentUserIdRef.current;
        const partnerId = incoming.senderId === uid ? incoming.recipientId : incoming.senderId;
        if (!isAfterClear(incoming.createdAt, clearedAtByPartner.get(partnerId))) return;
        const activeViewingContact = isConsultationVisibleRef.current
          ? selectedContactRef.current
          : null;
        const isNew = updateOnNewMessage(
          incoming,
          uid,
          activeViewingContact,
          isTabVisibleRef.current,
        );

        subscribersRef.current.forEach((listener) => {
          listener.onMessage?.(incoming);
        });

        if (isNew && incoming.senderId !== uid && !isConsultationVisibleRef.current) {
          const existingConv = conversationsRef.current.find(
            (c) => c.partnerId === incoming.senderId,
          );
          const fallbackRole: "ADVISOR" | "STUDENT" =
            currentUserRoleRef.current === "ADVISOR" ? "STUDENT" : "ADVISOR";
          const senderRole = existingConv?.partnerRole ?? fallbackRole;
          const senderName =
            existingConv?.partnerName ??
            (senderRole === "ADVISOR" ? "Cố vấn học tập" : "Sinh viên");

          if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
          }

          setIncomingToast({
            messageId: incoming.messageId,
            createdAt: incoming.createdAt,
            partnerId: incoming.senderId,
            senderName,
            senderRole,
            message: incoming.message,
          });

          toastTimerRef.current = setTimeout(() => {
            toastTimerRef.current = null;
            setIncomingToast((prev) =>
              prev?.messageId === incoming.messageId ? null : prev,
            );
          }, INCOMING_TOAST_DURATION_MS);
        }
      },
      onReadReceipt: (receipt) => {
        applyReadReceipt(receipt, currentUserIdRef.current);
        subscribersRef.current.forEach((listener) => {
          listener.onReadReceipt?.(receipt);
        });
      },
      onMessageChange: (changeEvent) => {
        if (
          changeEvent.eventType === "MESSAGE_RECALLED" ||
          changeEvent.actorId === currentUserIdRef.current
        ) {
          removedMessageIds.add(changeEvent.messageId);
        }
        if (
          changeEvent.eventType === "MESSAGE_RECALLED" &&
          incomingToastRef.current?.messageId === changeEvent.messageId
        ) {
          dismissIncomingToast();
        }
        subscribersRef.current.forEach((listener) => {
          listener.onMessageChange?.(changeEvent);
        });
        refreshConversations({ silent: true });
      },
      onServerError: (errEvent) => {
        if (!errEvent.clientMessageId) {
          setSocketError(errEvent.message || "Không thể gửi tin nhắn.");
        }
        subscribersRef.current.forEach((listener) => {
          listener.onServerError?.(errEvent);
        });
      },
      onConnectionChange: (connected, info) => {
        if (connected) {
          setRawConnectionStatus("connected");
          setSocketError(null);
          if (info?.isReconnect) {
            refreshConversations({ silent: true, refreshAvatars: true });
          }
        } else {
          const hasToken = Boolean(authStorage.getToken());
          setRawConnectionStatus(!info?.permanent && hasToken ? "reconnecting" : "disconnected");
        }

        subscribersRef.current.forEach((listener) => {
          listener.onConnectionChange?.(connected, info);
        });
      },
      onError: (err) => {
        setSocketError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ");
      },
    };
  }, [applyReadReceipt, clearedAtByPartner, dismissIncomingToast, handleConversationCleared,
    refreshConversations, removedMessageIds, updateOnNewMessage]);

  useEffect(() => {
    if (!enabled || !currentUserId) return;

    const socket = new ChatSocketService(currentUserRole);
    socketRef.current = socket;
    socket.connect(buildSocketHandlers());

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [buildSocketHandlers, currentUserId, currentUserRole, enabled]);

  const subscribeSocketEvents = useCallback((listener: ChatViewSocketListener) => {
    subscribersRef.current.add(listener);
    return () => {
      subscribersRef.current.delete(listener);
    };
  }, []);

  const sendSocketMessage = useCallback((message: SendChatMessageRequest): boolean => {
    return socketRef.current?.send(message) ?? false;
  }, []);

  const reconnectSocket = useCallback(() => {
    if (!enabled || !currentUserIdRef.current) return;
    setRawConnectionStatus("connecting");
    setSocketError(null);
    socketRef.current?.reconnect(buildSocketHandlers());
  }, [buildSocketHandlers, enabled]);

  const handleSelectConversation = useCallback((item: ChatConversationItem) => {
    const contact: ChatContact = {
      accountId: item.partnerId,
      fullName: item.partnerName,
      role: item.partnerRole,
      departmentName: item.partnerDepartment,
    };
    selectedContactRef.current = contact;
    setSelectedContact(contact);
    setDockView("thread");
  }, []);

  const handleSelectAdvisorFromDialog = useCallback(
    (advisor: ChatContact) => {
      const existing = conversationsRef.current.find((c) => c.partnerId === advisor.accountId);
      if (existing) {
        handleSelectConversation(existing);
      } else {
        selectedContactRef.current = advisor;
        setSelectedContact(advisor);
        setDockView("thread");
      }
    },
    [handleSelectConversation],
  );

  const openConversationByPartner = useCallback(
    (
      partnerId: string,
      fallbackName?: string,
      fallbackRole?: "ADVISOR" | "STUDENT",
    ) => {
      const existing = conversationsRef.current.find((c) => c.partnerId === partnerId);
      if (existing) {
        handleSelectConversation(existing);
        return;
      }
      const contact: ChatContact = {
        accountId: partnerId,
        fullName:
          fallbackName ||
          (currentUserRoleRef.current === "ADVISOR" ? "Sinh viên" : "Cố vấn học tập"),
        role:
          fallbackRole ||
          (currentUserRoleRef.current === "ADVISOR" ? "STUDENT" : "ADVISOR"),
      };
      selectedContactRef.current = contact;
      setSelectedContact(contact);
      setDockView("thread");
    },
    [handleSelectConversation],
  );

  const totalUnreadCount = useMemo(
    () => conversations.reduce((sum, item) => sum + (item.unreadCount ?? 0), 0),
    [conversations],
  );

  const connectionStatus: ChatConnectionStatus =
    enabled && currentUserId ? rawConnectionStatus : "disconnected";

  const value = useMemo<ConsultationContextType>(
    () => ({
      searchTerm,
      setSearchTerm,
      selectedContact,
      setSelectedContact,
      isAdvisorDialogOpen,
      setIsAdvisorDialogOpen,
      conversations,
      avatarRevision,
      totalUnreadCount,
      isConversationsLoading,
      conversationsError,
      connectionStatus,
      socketError,
      isTabVisible,
      incomingToast,
      dismissIncomingToast,
      isDockOpen,
      hasOpenedDockOnce,
      dockView,
      setDockView,
      openConsultationDock,
      closeConsultationDock,
      toggleConsultationDock,
      draftByPartner,
      setDraftForPartner,
      refreshConversations,
      updateOnNewMessage,
      applyReadReceipt,
      markLocalConversationRead,
      sendSocketMessage,
      reconnectSocket,
      subscribeSocketEvents,
      removedMessageIds,
      clearedAtByPartner,
      handleConversationCleared,
      handleSelectConversation,
      handleSelectAdvisorFromDialog,
      openConversationByPartner,
    }),
    [
      applyReadReceipt,
      avatarRevision,
      closeConsultationDock,
      connectionStatus,
      conversations,
      conversationsError,
      dismissIncomingToast,
      dockView,
      draftByPartner,
      handleSelectAdvisorFromDialog,
      handleSelectConversation,
      hasOpenedDockOnce,
      incomingToast,
      isAdvisorDialogOpen,
      isConversationsLoading,
      isDockOpen,
      isTabVisible,
      markLocalConversationRead,
      openConsultationDock,
      openConversationByPartner,
      reconnectSocket,
      refreshConversations,
      removedMessageIds,
      clearedAtByPartner,
      handleConversationCleared,
      searchTerm,
      selectedContact,
      sendSocketMessage,
      setDraftForPartner,
      socketError,
      subscribeSocketEvents,
      toggleConsultationDock,
      totalUnreadCount,
      updateOnNewMessage,
    ],
  );

  return (
    <ConsultationContext.Provider value={value}>
      {children}
    </ConsultationContext.Provider>
  );
}

export function useConsultation() {
  const context = useContext(ConsultationContext);

  if (!context) {
    throw new Error("useConsultation phải được sử dụng bên trong ConsultationProvider");
  }

  return context;
}
