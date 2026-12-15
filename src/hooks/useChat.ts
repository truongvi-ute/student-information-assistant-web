import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useConsultation, type ChatViewSocketListener } from "@/contexts/ConsultationContext";
import { chatService } from "@/services/chat.service";
import type {
  ChatConnectionStatus,
  ChatUiMessage,
  SendChatMessageRequest,
} from "@/types/chat";
import { generateClientMessageId, maxIsoTimestamp } from "@/utils/client-message-id";
import {
  ChatHistorySyncCoordinator,
  isAfterClear,
  mergeMessages,
  type ChatHistorySyncState,
} from "./chat-history-sync";

const ACK_TIMEOUT_MS = 10_000;

export type UseChatOptions = {
  currentUserId: string;
  contactId: string | null;
  initialPartnerLastReadAt?: string | null;
  hasUnread?: boolean;
  isTabVisible?: boolean;
  connectionStatus: ChatConnectionStatus;
  socketError: string | null;
  sendSocketMessage: (message: SendChatMessageRequest) => boolean;
  reconnectSocket: () => void;
  subscribeSocketEvents: (listener: ChatViewSocketListener) => () => void;
  onMarkedRead?: (partnerId: string, lastReadAt: string | null) => void;
  onConversationsChanged?: () => void;
};

export function useChat({
  currentUserId,
  contactId,
  initialPartnerLastReadAt = null,
  hasUnread = false,
  isTabVisible = true,
  connectionStatus,
  socketError,
  sendSocketMessage,
  reconnectSocket,
  subscribeSocketEvents,
  onMarkedRead,
  onConversationsChanged,
}: UseChatOptions) {
  const { removedMessageIds, clearedAtByPartner } = useConsultation();
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<ChatHistorySyncState>({
    page: 0,
    hasNext: false,
    isFetchingHistory: false,
    loadedContactId: null,
    historyErrorState: null,
  });
  const [partnerReadAtByContact, setPartnerReadAtByContact] = useState<
    Record<string, string | null>
  >({});

  const pendingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const coordinatorRef = useRef<ChatHistorySyncCoordinator | null>(null);

  const currentUserIdRef = useRef(currentUserId);
  const activeContactIdRef = useRef(contactId);
  const myLastReadAtByContactRef = useRef<Map<string, string | null>>(new Map());
  const inFlightReadAtByContactRef = useRef<Map<string, string | null>>(new Map());

  const onMarkedReadRef = useRef(onMarkedRead);
  const onConversationsChangedRef = useRef(onConversationsChanged);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
    activeContactIdRef.current = contactId;
    onMarkedReadRef.current = onMarkedRead;
    onConversationsChangedRef.current = onConversationsChanged;
  });

  const clearAckTimer = useCallback((clientMessageId?: string | null) => {
    if (!clientMessageId) return;
    const existingTimer = pendingTimersRef.current.get(clientMessageId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      pendingTimersRef.current.delete(clientMessageId);
    }
  }, []);

  const scheduleAckTimeout = useCallback(
    (clientMessageId: string) => {
      clearAckTimer(clientMessageId);
      const timer = setTimeout(() => {
        pendingTimersRef.current.delete(clientMessageId);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.clientMessageId === clientMessageId && msg.deliveryStatus === "sending"
              ? {
                  ...msg,
                  deliveryStatus: "failed",
                  errorMessage: "Quá thời gian chờ phản hồi từ máy chủ.",
                }
              : msg,
          ),
        );
      }, ACK_TIMEOUT_MS);
      pendingTimersRef.current.set(clientMessageId, timer);
    },
    [clearAckTimer],
  );

  const getCoordinator = useCallback(() => {
    if (!coordinatorRef.current) {
      coordinatorRef.current = new ChatHistorySyncCoordinator({
        currentUserId: currentUserIdRef.current,
        contactId: activeContactIdRef.current,
        removedMessageIds,
        clearedAtByPartner,
        fetchHistory: (targetContactId, targetPage) =>
          chatService.getHistory(targetContactId, targetPage),
        updateMessages: setMessages,
        onStateChange: setSyncState,
        onHistoryApplied: (targetContactId, data, formatted) => {
          for (const msg of formatted) {
            if (msg.clientMessageId) {
              clearAckTimer(msg.clientMessageId);
            }
          }

          if (data.partnerLastReadAt) {
            setPartnerReadAtByContact((prev) => {
              const nextReadAt = maxIsoTimestamp(prev[targetContactId], data.partnerLastReadAt);
              if (nextReadAt === (prev[targetContactId] ?? null)) {
                return prev;
              }
              return {
                ...prev,
                [targetContactId]: nextReadAt,
              };
            });
          }

          if (data.myLastReadAt) {
            myLastReadAtByContactRef.current.set(
              targetContactId,
              maxIsoTimestamp(
                myLastReadAtByContactRef.current.get(targetContactId),
                data.myLastReadAt,
              ),
            );
          }
        },
      });
    }
    return coordinatorRef.current;
  }, [clearAckTimer, clearedAtByPartner, removedMessageIds]);

  useEffect(() => {
    const timers = pendingTimersRef.current;
    const unsubscribe = subscribeSocketEvents({
      onMessage: (incoming) => {
        const confirmed = getCoordinator().handleIncomingMessage(incoming);
        if (confirmed) {
          clearAckTimer(incoming.clientMessageId);
        }
      },
      onMessageChange: (changeEvent) => {
        void getCoordinator().handleMessageChange(changeEvent);
      },
      onConversationCleared: (event) => {
        inFlightReadAtByContactRef.current.delete(event.partnerId);
        getCoordinator().handleConversationCleared(event);
      },
      onReadReceipt: (receipt) => {
        const me = currentUserIdRef.current;

        if (receipt.readerId === me) {
          myLastReadAtByContactRef.current.set(
            receipt.partnerId,
            maxIsoTimestamp(
              myLastReadAtByContactRef.current.get(receipt.partnerId),
              receipt.lastReadAt,
            ),
          );
          return;
        }

        setPartnerReadAtByContact((prev) => {
          const nextReadAt = maxIsoTimestamp(prev[receipt.readerId], receipt.lastReadAt);
          if (nextReadAt === (prev[receipt.readerId] ?? null)) {
            return prev;
          }
          return {
            ...prev,
            [receipt.readerId]: nextReadAt,
          };
        });
      },
      onServerError: (errEvent) => {
        if (errEvent.clientMessageId) {
          clearAckTimer(errEvent.clientMessageId);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.clientMessageId === errEvent.clientMessageId &&
              msg.senderId === currentUserIdRef.current
                ? {
                    ...msg,
                    deliveryStatus: "failed",
                    errorMessage: errEvent.message || "Không thể gửi tin nhắn.",
                  }
                : msg,
            ),
          );
          return;
        }
        setLocalError(errEvent.message || "Không thể gửi tin nhắn.");
      },
      onConnectionChange: (connected, info) => {
        if (connected) {
          setLocalError(null);
          if (info?.isReconnect && activeContactIdRef.current) {
            void getCoordinator().refreshHistory(activeContactIdRef.current, {
              mode: "reconnect",
            });
          }
          return;
        }

        timers.forEach((timer) => clearTimeout(timer));
        timers.clear();

        setMessages((prev) =>
          prev.map((msg) =>
            msg.deliveryStatus === "sending"
              ? {
                  ...msg,
                  deliveryStatus: "failed",
                  errorMessage: "Mất kết nối trong lúc gửi.",
                }
              : msg,
          ),
        );
      },
    });

    return () => {
      unsubscribe();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, [clearAckTimer, getCoordinator, subscribeSocketEvents]);

  useEffect(() => {
    const coordinator = getCoordinator();
    coordinator.setCurrentUserId(currentUserId);
    coordinator.setActiveContact(contactId);

    if (contactId) {
      void coordinator.refreshHistory(contactId, { mode: "initial" });
    }

    return () => {
      coordinator.setActiveContact(null);
    };
  }, [contactId, currentUserId, getCoordinator]);

  const effectiveHistoryLoading =
    Boolean(contactId) &&
    (syncState.isFetchingHistory || syncState.loadedContactId !== contactId);

  const historyError =
    contactId && syncState.historyErrorState?.contactId === contactId
      ? syncState.historyErrorState.message
      : null;

  useEffect(() => {
    if (!contactId || effectiveHistoryLoading || !isTabVisible) return;

    let latestPartnerMsg: ChatUiMessage | undefined;
    let latestConfirmedConvMsg: ChatUiMessage | undefined;

    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (
        !m ||
        m.messageId.startsWith("temp:") ||
        m.deliveryStatus === "sending" ||
        m.deliveryStatus === "failed"
      ) {
        continue;
      }
      const belongsToConv =
        (m.senderId === contactId && m.recipientId === currentUserId) ||
        (m.senderId === currentUserId && m.recipientId === contactId);
      if (!belongsToConv) continue;

      if (!latestConfirmedConvMsg) {
        latestConfirmedConvMsg = m;
      }
      if (m.senderId === contactId && m.recipientId === currentUserId) {
        latestPartnerMsg = m;
        break;
      }
    }

    const targetMsg = latestPartnerMsg ?? (hasUnread ? latestConfirmedConvMsg : undefined);
    if (!targetMsg) return;
    if (!isAfterClear(targetMsg.createdAt, clearedAtByPartner.get(contactId))) return;

    const targetTs = Date.parse(targetMsg.createdAt);
    if (Number.isNaN(targetTs)) return;

    const knownReadIso = myLastReadAtByContactRef.current.get(contactId);
    const knownReadTs = knownReadIso ? Date.parse(knownReadIso) : -1;
    const inFlightIso = inFlightReadAtByContactRef.current.get(contactId);
    const inFlightTs = inFlightIso ? Date.parse(inFlightIso) : -1;

    if (targetTs <= knownReadTs || targetTs <= inFlightTs) {
      return;
    }

    inFlightReadAtByContactRef.current.set(contactId, targetMsg.createdAt);

    chatService
      .markConversationRead({
        contactId,
        lastMessageId: targetMsg.messageId,
      })
      .then((res) => {
        const effectiveIso = res.lastReadAt;
        if (!effectiveIso || !isAfterClear(effectiveIso, clearedAtByPartner.get(contactId))) return;
        myLastReadAtByContactRef.current.set(
          contactId,
          maxIsoTimestamp(myLastReadAtByContactRef.current.get(contactId), effectiveIso),
        );
        onMarkedReadRef.current?.(contactId, effectiveIso);
      })
      .catch(() => {
        const currentInFlight = inFlightReadAtByContactRef.current.get(contactId);
        if (currentInFlight === targetMsg.createdAt) {
          inFlightReadAtByContactRef.current.delete(contactId);
        }
      });
  }, [clearedAtByPartner, contactId, currentUserId, effectiveHistoryLoading, hasUnread, isTabVisible, messages]);

  const loadOlder = useCallback(async () => {
    await getCoordinator().loadOlder();
  }, [getCoordinator]);

  const sendMessage = useCallback(
    (text: string, recipientId: string): boolean => {
      const trimmed = text.trim();
      const me = currentUserIdRef.current;
      if (!trimmed || !recipientId || !me) return false;

      const clientMessageId = generateClientMessageId();
      const sent = sendSocketMessage({
        recipientId,
        message: trimmed,
        clientMessageId,
      });

      const optimistic: ChatUiMessage = {
        messageId: `temp:${clientMessageId}`,
        clientMessageId,
        senderId: me,
        recipientId,
        message: trimmed,
        createdAt: new Date().toISOString(),
        type: "CHAT",
        deliveryStatus: sent ? "sending" : "failed",
        errorMessage: sent ? null : "Mất kết nối máy chủ. Nhấn Gửi lại khi kết nối phục hồi.",
      };

      setMessages((prev) => mergeMessages(prev, [optimistic]));
      if (sent) {
        scheduleAckTimeout(clientMessageId);
      }

      return true;
    },
    [scheduleAckTimeout, sendSocketMessage],
  );

  const retryMessage = useCallback(
    (clientMessageId: string) => {
      const target = messages.find(
        (m) => m.clientMessageId === clientMessageId && m.deliveryStatus === "failed",
      );
      if (!target) return;

      const sent = sendSocketMessage({
        recipientId: target.recipientId,
        message: target.message,
        clientMessageId,
      });

      if (!sent) {
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId
              ? {
                  ...m,
                  deliveryStatus: "failed",
                  errorMessage: "Chưa kết nối lại được máy chủ. Vui lòng thử lại sau.",
                }
              : m,
          ),
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === clientMessageId
            ? {
                ...m,
                deliveryStatus: "sending",
                errorMessage: null,
              }
            : m,
        ),
      );
      scheduleAckTimeout(clientMessageId);
    },
    [messages, scheduleAckTimeout, sendSocketMessage],
  );

  const deleteFailedMessage = useCallback(
    (clientMessageId: string) => {
      clearAckTimer(clientMessageId);
      setMessages((prev) =>
        prev.filter(
          (m) => !(m.clientMessageId === clientMessageId && m.deliveryStatus === "failed"),
        ),
      );
    },
    [clearAckTimer],
  );

  const hideMessageForMe = useCallback(
    async (messageId: string): Promise<void> => {
      if (!messageId) return;
      const targetContactId = activeContactIdRef.current;
      await chatService.hideMessageForMe(messageId);
      void getCoordinator().handleLocalMutationSuccess(
        "hide",
        messageId,
        targetContactId,
      );
      onConversationsChangedRef.current?.();
    },
    [getCoordinator],
  );

  const recallMessage = useCallback(
    async (messageId: string): Promise<void> => {
      if (!messageId) return;
      const targetContactId = activeContactIdRef.current;
      await chatService.recallMessage(messageId);
      void getCoordinator().handleLocalMutationSuccess(
        "recall",
        messageId,
        targetContactId,
      );
      onConversationsChangedRef.current?.();
    },
    [getCoordinator],
  );

  const reconnect = useCallback(() => {
    setLocalError(null);
    reconnectSocket();
  }, [reconnectSocket]);

  const retryHistory = useCallback(() => {
    if (!contactId) return;
    void getCoordinator().refreshHistory(contactId, { mode: "initial" });
  }, [contactId, getCoordinator]);

  const partnerLastReadAt = contactId
    ? maxIsoTimestamp(initialPartnerLastReadAt, partnerReadAtByContact[contactId] ?? null)
    : null;

  return {
    messages,
    isConnected: connectionStatus === "connected",
    connectionStatus,
    error: localError || socketError,
    partnerLastReadAt,
    sendMessage,
    retryMessage,
    deleteFailedMessage,
    hideMessageForMe,
    recallMessage,
    reconnect,
    loadOlder,
    isHistoryLoading: effectiveHistoryLoading,
    historyError,
    hasOlder: syncState.hasNext,
    retryHistory,
  };
}
