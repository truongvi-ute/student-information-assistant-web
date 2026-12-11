import type {
  ChatHistoryResponse,
  ChatMessageChangeEvent,
  ChatMessageEvent,
  ChatUiMessage,
} from "../types/chat";

export type HistoryRefreshMode = "initial" | "reconnect" | "mutation";

export type HistoryErrorState = {
  contactId: string;
  message: string;
};

export type ChatHistorySyncState = {
  page: number;
  hasNext: boolean;
  isFetchingHistory: boolean;
  loadedContactId: string | null;
  historyErrorState: HistoryErrorState | null;
};

const MUTATION_DEDUP_WINDOW_MS = 5_000;

export function isConversationBetween(
  msg: ChatUiMessage,
  userA: string,
  userB: string,
): boolean {
  return (
    (msg.senderId === userA && msg.recipientId === userB) ||
    (msg.senderId === userB && msg.recipientId === userA)
  );
}

export function isChangeEventForConversation(
  event: ChatMessageChangeEvent,
  currentUserId: string,
  contactId: string,
): boolean {
  if (!currentUserId || !contactId) return false;
  return (
    (event.actorId === currentUserId && event.partnerId === contactId) ||
    (event.actorId === contactId && event.partnerId === currentUserId)
  );
}

export function mergeMessages(
  current: ChatUiMessage[],
  incoming: ChatUiMessage[],
): ChatUiMessage[] {
  const merged = [...current];

  for (const msg of incoming) {
    const normalized: ChatUiMessage = {
      ...msg,
      deliveryStatus: msg.deliveryStatus ?? "sent",
      errorMessage: msg.errorMessage ?? null,
    };

    const existingIdx = merged.findIndex(
      (item) =>
        item.messageId === normalized.messageId ||
        (Boolean(normalized.clientMessageId) &&
          item.clientMessageId === normalized.clientMessageId &&
          item.senderId === normalized.senderId),
    );

    if (existingIdx >= 0) {
      merged[existingIdx] = normalized;
    } else {
      merged.push(normalized);
    }
  }

  return merged
    .map((item, idx) => ({ item, idx, ts: Date.parse(item.createdAt) }))
    .sort((a, b) => {
      const timeDiff = a.ts - b.ts;
      if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
        return timeDiff;
      }
      return a.idx - b.idx;
    })
    .map(({ item }) => item);
}

export function formatHistoryMessages(data: ChatHistoryResponse): ChatUiMessage[] {
  return data.messages.map((m) => ({
    ...m,
    conversationId: m.conversationId ?? data.conversationId ?? null,
    type: "CHAT",
    messageType: m.messageType ?? "TEXT",
    forwardedContext: m.forwardedContext ?? null,
    deliveryStatus: "sent",
    errorMessage: null,
  }));
}

export function replaceConfirmedHistory(
  prev: ChatUiMessage[],
  currentUserId: string,
  targetContactId: string,
  formatted: ChatUiMessage[],
): ChatUiMessage[] {
  const otherPendingMessages = prev.filter(
    (m) =>
      !isConversationBetween(m, currentUserId, targetContactId) &&
      m.deliveryStatus &&
      m.deliveryStatus !== "sent",
  );
  const contactPendingMessages = prev.filter(
    (m) =>
      isConversationBetween(m, currentUserId, targetContactId) &&
      m.deliveryStatus &&
      m.deliveryStatus !== "sent",
  );
  const mergedContact = mergeMessages(contactPendingMessages, formatted);
  return mergeMessages(otherPendingMessages, mergedContact);
}

export function clearConfirmedHistoryForContact(
  prev: ChatUiMessage[],
  currentUserId: string,
  targetContactId: string,
): ChatUiMessage[] {
  return prev.filter((m) => {
    if (!isConversationBetween(m, currentUserId, targetContactId)) {
      return Boolean(m.deliveryStatus && m.deliveryStatus !== "sent");
    }
    return Boolean(m.deliveryStatus && m.deliveryStatus !== "sent");
  });
}

export type ChatHistorySyncCoordinatorOptions = {
  currentUserId: string;
  contactId: string | null;
  fetchHistory: (contactId: string, page: number) => Promise<ChatHistoryResponse>;
  updateMessages: (updater: (prev: ChatUiMessage[]) => ChatUiMessage[]) => void;
  onStateChange: (state: ChatHistorySyncState) => void;
  onHistoryApplied?: (
    contactId: string,
    data: ChatHistoryResponse,
    formatted: ChatUiMessage[],
  ) => void;
  now?: () => number;
  removedMessageIds?: Set<string>;
};

export class ChatHistorySyncCoordinator {
  private currentUserId: string;
  private activeContactId: string | null;
  private readonly fetchHistory: (
    contactId: string,
    page: number,
  ) => Promise<ChatHistoryResponse>;
  private readonly updateMessages: (
    updater: (prev: ChatUiMessage[]) => ChatUiMessage[],
  ) => void;
  private readonly onStateChange: (state: ChatHistorySyncState) => void;
  private readonly onHistoryApplied?: (
    contactId: string,
    data: ChatHistoryResponse,
    formatted: ChatUiMessage[],
  ) => void;
  private readonly now: () => number;
  private readonly removedMessageIds: Set<string>;

  private requestSeq = 0;
  private page = 0;
  private hasNext = false;
  private isFetchingHistory = false;
  private isSyncingPageZero = false;
  private needsPageZeroSync = false;
  private loadedContactId: string | null = null;
  private historyErrorState: HistoryErrorState | null = null;
  private readonly recentMutationRefreshes = new Map<string, number>();
  private readonly bufferedLiveMessages = new Map<string, ChatUiMessage>();

  constructor(options: ChatHistorySyncCoordinatorOptions) {
    this.currentUserId = options.currentUserId;
    this.activeContactId = options.contactId;
    this.fetchHistory = options.fetchHistory;
    this.updateMessages = options.updateMessages;
    this.onStateChange = options.onStateChange;
    this.onHistoryApplied = options.onHistoryApplied;
    this.now = options.now ?? Date.now;
    this.removedMessageIds = options.removedMessageIds ?? new Set<string>();
  }

  getState(): ChatHistorySyncState {
    return {
      page: this.page,
      hasNext: this.hasNext && !this.needsPageZeroSync,
      isFetchingHistory: this.isFetchingHistory,
      loadedContactId: this.loadedContactId,
      historyErrorState: this.historyErrorState,
    };
  }

  setCurrentUserId(userId: string): void {
    this.currentUserId = userId;
  }

  setActiveContact(contactId: string | null): void {
    if (this.activeContactId === contactId) {
      return;
    }
    this.activeContactId = contactId;
    this.requestSeq++;
    this.page = 0;
    this.hasNext = false;
    this.isFetchingHistory = false;
    this.isSyncingPageZero = false;
    this.needsPageZeroSync = false;
    this.bufferedLiveMessages.clear();
    this.emitState();
  }

  handleIncomingMessage(incoming: ChatMessageEvent): ChatUiMessage | null {
    if (incoming.type && incoming.type !== "CHAT") {
      return null;
    }
    if (this.removedMessageIds.has(incoming.messageId)) return null;

    const confirmed: ChatUiMessage = {
      ...incoming,
      messageType: incoming.messageType ?? "TEXT",
      forwardedContext: incoming.forwardedContext ?? null,
      deliveryStatus: "sent",
      errorMessage: null,
    };

    this.updateMessages((prev) => mergeMessages(prev, [confirmed]));

    if (
      this.isSyncingPageZero &&
      this.activeContactId &&
      isConversationBetween(confirmed, this.currentUserId, this.activeContactId)
    ) {
      this.bufferedLiveMessages.set(confirmed.messageId, confirmed);
    }

    return confirmed;
  }

  async refreshHistory(
    targetContactId: string,
    options?: { mode?: HistoryRefreshMode },
  ): Promise<void> {
    if (!targetContactId) return;
    const mode: HistoryRefreshMode = options?.mode ?? "initial";
    const requestSeq = ++this.requestSeq;
    const me = this.currentUserId;

    if (mode === "reconnect") {
      this.bufferedLiveMessages.clear();
    }
    this.isSyncingPageZero = true;
    this.isFetchingHistory = mode === "initial";
    if (mode === "initial") {
      this.page = 0;
      this.historyErrorState = null;
    }
    this.emitState();

    try {
      const data = await this.fetchHistory(targetContactId, 0);
      if (
        this.activeContactId !== targetContactId ||
        requestSeq !== this.requestSeq
      ) {
        return;
      }

      const bufferedForContact = [...this.bufferedLiveMessages.values()].filter(
        (m) => !this.removedMessageIds.has(m.messageId) && isConversationBetween(m, me, targetContactId),
      );
      this.bufferedLiveMessages.clear();

      const formatted = formatHistoryMessages(data).filter((m) => !this.removedMessageIds.has(m.messageId));
      const formattedWithLive =
        bufferedForContact.length > 0
          ? mergeMessages(formatted, bufferedForContact)
          : formatted;

      this.updateMessages((prev) =>
        replaceConfirmedHistory(prev, me, targetContactId, formattedWithLive),
      );
      this.onHistoryApplied?.(targetContactId, data, formattedWithLive);

      this.page = 0;
      this.hasNext = data.hasNext;
      this.needsPageZeroSync = false;
      this.loadedContactId = targetContactId;
      this.historyErrorState = null;
      this.isFetchingHistory = false;
      this.isSyncingPageZero = false;
      this.emitState();
    } catch (err: unknown) {
      if (
        this.activeContactId !== targetContactId ||
        requestSeq !== this.requestSeq
      ) {
        return;
      }

      this.bufferedLiveMessages.clear();
      this.isFetchingHistory = false;
      this.isSyncingPageZero = false;

      if (mode === "reconnect") {
        this.updateMessages((prev) =>
          clearConfirmedHistoryForContact(prev, me, targetContactId),
        );
        this.page = 0;
        this.hasNext = false;
        this.needsPageZeroSync = false;
        this.loadedContactId = targetContactId;
        this.historyErrorState = {
          contactId: targetContactId,
          message:
            err instanceof Error
              ? err.message
              : "Không thể đồng bộ lại lịch sử tin nhắn sau khi kết nối lại",
        };
      } else {
        this.loadedContactId = targetContactId;
        this.historyErrorState = {
          contactId: targetContactId,
          message:
            err instanceof Error
              ? err.message
              : "Không thể tải lịch sử tin nhắn",
        };
      }
      this.emitState();
    }
  }

  async loadOlder(): Promise<void> {
    const targetContactId = this.activeContactId;
    if (
      !targetContactId ||
      !this.hasNext ||
      this.needsPageZeroSync ||
      this.isFetchingHistory ||
      this.isSyncingPageZero ||
      this.loadedContactId !== targetContactId
    ) {
      return;
    }

    const nextPage = this.page + 1;
    const requestSeq = ++this.requestSeq;
    this.isFetchingHistory = true;
    this.emitState();

    try {
      const data = await this.fetchHistory(targetContactId, nextPage);
      if (
        this.activeContactId !== targetContactId ||
        requestSeq !== this.requestSeq
      ) {
        return;
      }

      const formatted = formatHistoryMessages(data).filter((m) => !this.removedMessageIds.has(m.messageId));
      this.updateMessages((prev) => mergeMessages(prev, formatted));
      this.onHistoryApplied?.(targetContactId, data, formatted);

      this.page = nextPage;
      this.hasNext = data.hasNext;
      if (this.historyErrorState?.contactId === targetContactId) {
        this.historyErrorState = null;
      }
      this.isFetchingHistory = false;
      this.emitState();
    } catch (err: unknown) {
      if (
        this.activeContactId !== targetContactId ||
        requestSeq !== this.requestSeq
      ) {
        return;
      }

      this.historyErrorState = {
        contactId: targetContactId,
        message:
          err instanceof Error
            ? err.message
            : "Không thể tải thêm tin nhắn",
      };
      this.isFetchingHistory = false;
      this.emitState();
    }
  }

  handleMessageChange(event: ChatMessageChangeEvent): Promise<void> | undefined {
    const me = this.currentUserId;
    if (event.eventType === "MESSAGE_HIDDEN" && event.actorId !== me) {
      return undefined;
    }

    this.removedMessageIds.add(event.messageId);
    this.bufferedLiveMessages.delete(event.messageId);
    this.updateMessages((prev) =>
      prev.filter((m) => m.messageId !== event.messageId),
    );

    const activeContactId = this.activeContactId;
    if (
      !activeContactId ||
      !isChangeEventForConversation(event, me, activeContactId)
    ) {
      return undefined;
    }

    const kind = event.eventType === "MESSAGE_HIDDEN" ? "hide" : "recall";
    if (!this.shouldTriggerMutationRefresh(activeContactId, kind, event.messageId)) {
      return undefined;
    }

    this.needsPageZeroSync = true;
    return this.refreshHistory(activeContactId, { mode: "mutation" });
  }

  handleLocalMutationSuccess(
    kind: "hide" | "recall",
    messageId: string,
    targetContactId: string | null,
  ): Promise<void> | undefined {
    if (!messageId) return undefined;

    this.removedMessageIds.add(messageId);
    this.bufferedLiveMessages.delete(messageId);
    this.updateMessages((prev) =>
      prev.filter((m) => m.messageId !== messageId),
    );

    if (!targetContactId || this.activeContactId !== targetContactId) {
      return undefined;
    }

    if (!this.shouldTriggerMutationRefresh(targetContactId, kind, messageId)) {
      return undefined;
    }

    this.needsPageZeroSync = true;
    return this.refreshHistory(targetContactId, { mode: "mutation" });
  }

  private shouldTriggerMutationRefresh(
    contactId: string,
    kind: "hide" | "recall",
    messageId: string,
  ): boolean {
    const nowMs = this.now();
    for (const [key, recordedAt] of this.recentMutationRefreshes.entries()) {
      if (nowMs - recordedAt > MUTATION_DEDUP_WINDOW_MS) {
        this.recentMutationRefreshes.delete(key);
      }
    }

    const dedupKey = `${contactId}:${kind}:${messageId}`;
    const lastTriggered = this.recentMutationRefreshes.get(dedupKey);
    if (
      lastTriggered !== undefined &&
      nowMs - lastTriggered <= MUTATION_DEDUP_WINDOW_MS
    ) {
      return false;
    }

    this.recentMutationRefreshes.set(dedupKey, nowMs);
    return true;
  }

  private emitState(): void {
    this.onStateChange(this.getState());
  }
}
