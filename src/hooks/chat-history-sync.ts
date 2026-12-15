import type {
  ChatConversationItem,
  ChatHistoryResponse,
  ChatMessageChangeEvent,
  ChatMessageEvent,
  ChatUiMessage,
  ConversationClearedEvent,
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

export function isAfterClear(createdAt: string, clearedAt?: string | null): boolean {
  return !clearedAt || Date.parse(createdAt) > Date.parse(clearedAt);
}

export function rememberClear(
  clearedAtByPartner: Map<string, string>,
  partnerId: string,
  clearedAt?: string | null,
): boolean {
  if (!clearedAt || !Number.isFinite(Date.parse(clearedAt))) return false;
  if (!isAfterClear(clearedAt, clearedAtByPartner.get(partnerId))) return false;
  clearedAtByPartner.set(partnerId, clearedAt);
  return true;
}

export function syncConversationClears(
  current: ChatConversationItem[],
  fetched: ChatConversationItem[],
  clearedAtByPartner: Map<string, string>,
  onCleared: (event: ConversationClearedEvent) => void,
) {
  const known = new Set(current.map((item) => item.partnerId));
  for (const { conversationId, partnerId, clearedAt } of fetched) {
    if (!clearedAt || !rememberClear(clearedAtByPartner, partnerId, clearedAt)) continue;
    // Danh sách có thể nhận mốc xóa trước WebSocket. Lần tải đầu chỉ ghi nhận mốc.
    if (known.has(partnerId)) onCleared({ conversationId, partnerId, clearedAt });
  }
}

export function needsConversationReload(
  before: ChatConversationItem[],
  current: ChatConversationItem[],
  fetched: ChatConversationItem[],
): boolean {
  if (before === current) return false;
  const missing = new Map(before.map((item) => [item.partnerId, item.lastMessageAt]));
  for (const item of fetched) missing.delete(item.partnerId);
  return current.some((item) => {
    const previous = missing.get(item.partnerId);
    return previous !== undefined && Date.parse(item.lastMessageAt) > Date.parse(previous);
  });
}

export function mergeConversationList(
  before: ChatConversationItem[],
  current: ChatConversationItem[],
  fetched: ChatConversationItem[],
  unreadDuringLoad?: ReadonlyMap<string, number[]>,
): ChatConversationItem[] {
  if (before === current) return fetched;

  // Chỉ giữ những thay đổi nhận được trong lúc chờ API.
  const previous = new Map(before.map((item) => [item.partnerId, item]));
  const result = new Map(fetched.map((item) => [item.partnerId, item]));
  for (const item of current) {
    const old = previous.get(item.partnerId);
    if (old === item) continue;

    const server = result.get(item.partnerId);
    const hasNewMessage = !old || Date.parse(item.lastMessageAt) > Date.parse(old.lastMessageAt);
    if (hasNewMessage && (!server || Date.parse(item.lastMessageAt) > Date.parse(server.lastMessageAt))) {
      if (server?.clearedAt && isAfterClear(server.clearedAt, item.clearedAt)) {
        // Sau khi xóa, chỉ cộng các tin chưa đọc đến sau tin cuối trong phản hồi.
        const lastAt = Date.parse(server.lastMessageAt);
        const incoming = unreadDuringLoad?.get(item.partnerId) ?? [];
        const extra = incoming.filter((time) => time > lastAt).length;
        result.set(item.partnerId, {
          ...item,
          clearedAt: server.clearedAt,
          unreadCount: item.unreadCount === 0 ? 0 : (server.unreadCount ?? 0) + extra,
        });
      } else {
        result.set(item.partnerId, item);
      }
      continue;
    }
    if (!server) continue;

    const updated = { ...server };
    if (item.partnerLastReadAt && (
      !server.partnerLastReadAt || Date.parse(item.partnerLastReadAt) > Date.parse(server.partnerLastReadAt)
    )) {
      updated.partnerLastReadAt = item.partnerLastReadAt;
    }
    if (old?.unreadCount && !item.unreadCount && Date.parse(item.lastMessageAt) >= Date.parse(server.lastMessageAt)) {
      updated.unreadCount = 0;
    }
    result.set(item.partnerId, updated);
  }
  return [...result.values()].sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
}

export function needsUnreadRefresh(item: ChatConversationItem, lastReadAt: string): boolean {
  // Tin cuối có thể do chính người đọc gửi, nên không thể suy ra số chưa đọc từ mốc này.
  return (item.unreadCount ?? 0) > 0 && Date.parse(item.lastMessageAt) > Date.parse(lastReadAt);
}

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
  clearedAtByPartner?: Map<string, string>;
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
  private readonly clearedAtByPartner: Map<string, string>;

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
    this.clearedAtByPartner = options.clearedAtByPartner ?? new Map();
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

  handleConversationCleared({ partnerId, clearedAt }: ConversationClearedEvent) {
    const known = this.clearedAtByPartner.get(partnerId);
    if (known !== clearedAt && !rememberClear(this.clearedAtByPartner, partnerId, clearedAt)) return;
    const me = this.currentUserId;
    this.updateMessages((prev) => prev.filter((m) =>
      !isConversationBetween(m, me, partnerId) ||
      (m.deliveryStatus === "sent" && isAfterClear(m.createdAt, clearedAt)),
    ));
    if (this.activeContactId !== partnerId) return;

    // Hủy hiệu lực của cả trang đầu và trang lịch sử đang tải trước khi xóa.
    this.requestSeq++;
    this.page = 0;
    this.hasNext = false;
    this.isFetchingHistory = false;
    this.isSyncingPageZero = false;
    this.needsPageZeroSync = false;
    this.loadedContactId = partnerId;
    this.historyErrorState = null;
    this.bufferedLiveMessages.clear();
    this.emitState();
  }

  handleIncomingMessage(incoming: ChatMessageEvent): ChatUiMessage | null {
    if (incoming.type && incoming.type !== "CHAT") {
      return null;
    }
    if (this.removedMessageIds.has(incoming.messageId)) return null;
    const partnerId = incoming.senderId === this.currentUserId ? incoming.recipientId : incoming.senderId;
    if (!isAfterClear(incoming.createdAt, this.clearedAtByPartner.get(partnerId))) return null;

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

      rememberClear(this.clearedAtByPartner, targetContactId, data.clearedAt);
      const clearedAt = this.clearedAtByPartner.get(targetContactId);
      const bufferedForContact = [...this.bufferedLiveMessages.values()].filter(
        (m) => !this.removedMessageIds.has(m.messageId) && isConversationBetween(m, me, targetContactId)
          && isAfterClear(m.createdAt, clearedAt),
      );
      this.bufferedLiveMessages.clear();

      const formatted = formatHistoryMessages(data).filter(
        (m) => !this.removedMessageIds.has(m.messageId) && isAfterClear(m.createdAt, clearedAt),
      );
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

      if (rememberClear(this.clearedAtByPartner, targetContactId, data.clearedAt)) {
        return this.refreshHistory(targetContactId);
      }
      const clearedAt = this.clearedAtByPartner.get(targetContactId);
      const formatted = formatHistoryMessages(data).filter(
        (m) => !this.removedMessageIds.has(m.messageId) && isAfterClear(m.createdAt, clearedAt),
      );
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
