import { useCallback, useEffect, useRef, useState } from "react";
import { chatService } from "@/services/chat.service";
import type {
  ChatContact,
  ChatConversationItem,
  ChatMessageEvent,
  ChatReadReceiptEvent,
  ConversationClearedEvent,
} from "@/types/chat";
import { maxIsoTimestamp } from "@/utils/client-message-id";
import {
  isAfterClear,
  mergeConversationList,
  needsConversationReload,
  needsUnreadRefresh,
  rememberClear,
  syncConversationClears,
} from "./chat-history-sync";

const MAX_TRACKED_MESSAGE_IDS = 500;

export function useChatConversations(
  enabled: boolean,
  onConversationCleared: (event: ConversationClearedEvent) => void,
) {
  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const conversationsRef = useRef<ChatConversationItem[]>([]);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const [clearedAtByPartner] = useState(() => new Map<string, string>());
  const unreadDuringLoad = useRef<Map<string, number[]> | null>(null);
  const requestSeq = useRef(0);
  const pendingReadRefresh = useRef<string | null>(null);

  const updateConversations = useCallback((update: (items: ChatConversationItem[]) => ChatConversationItem[]) => {
    conversationsRef.current = update(conversationsRef.current);
    setConversations(conversationsRef.current);
  }, []);

  const loadConversations = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!enabled) return;
      const seq = ++requestSeq.current;
      let before = conversationsRef.current;
      const incoming = new Map<string, number[]>();
      unreadDuringLoad.current = incoming;
      try {
        let data = await chatService.getConversations();
        if (seq !== requestSeq.current) return;
        // Hội thoại vừa bị xóa ở tab khác có thể nhận tin mới khi danh sách chưa trả về mốc xóa.
        if (needsConversationReload(before, conversationsRef.current, data)) {
          before = conversationsRef.current;
          incoming.clear();
          data = await chatService.getConversations();
          if (seq !== requestSeq.current) return;
        }
        const current = conversationsRef.current;
        syncConversationClears(current, data, clearedAtByPartner, onConversationCleared);
        conversationsRef.current = mergeConversationList(before, current, data, incoming).filter(
          (item) => isAfterClear(item.lastMessageAt, clearedAtByPartner.get(item.partnerId)),
        );
        setConversations(conversationsRef.current);
        setError(null);
      } catch (err: unknown) {
        if (seq === requestSeq.current && !options?.silent) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách hội thoại");
        }
      } finally {
        if (seq === requestSeq.current) {
          unreadDuringLoad.current = null;
          setHasLoadedOnce(true);
          setIsRefreshing(false);
        }
      }
    },
    [clearedAtByPartner, enabled, onConversationCleared],
  );

  useEffect(() => {
    void loadConversations();
    return () => {
      requestSeq.current += 1;
      unreadDuringLoad.current = null;
    };
  }, [loadConversations]);

  const refreshConversations = useCallback((options?: { silent?: boolean; refreshAvatars?: boolean }) => {
    if (enabled && (!options?.silent || options.refreshAvatars)) setAvatarRevision((value) => value + 1);
    if (enabled && !options?.silent) setIsRefreshing(true);
    return loadConversations(options);
  }, [enabled, loadConversations]);

  const applyClear = useCallback((event: ConversationClearedEvent) => {
    const { partnerId, clearedAt } = event;
    if (!rememberClear(clearedAtByPartner, partnerId, clearedAt)) return;
    onConversationCleared(event);
    updateConversations((prev) => prev.filter(
      (item) => item.partnerId !== partnerId || isAfterClear(item.lastMessageAt, clearedAt),
    ));
    void refreshConversations({ silent: true });
  }, [clearedAtByPartner, onConversationCleared, refreshConversations, updateConversations]);

  const trackMessageId = useCallback((messageId?: string | null): boolean => {
    if (!messageId) return true;
    const seen = seenMessageIdsRef.current;
    if (seen.has(messageId)) {
      return false;
    }
    if (seen.size >= MAX_TRACKED_MESSAGE_IDS) {
      const oldest = seen.values().next().value;
      if (oldest) seen.delete(oldest);
    }
    seen.add(messageId);
    return true;
  }, []);

  const updateOnNewMessage = useCallback(
    (
      incoming: ChatMessageEvent,
      currentUserId: string,
      activeContact: ChatContact | null,
      isTabVisible = true,
    ): boolean => {
      if (incoming.type && incoming.type !== "CHAT") return false;

      const partnerId =
        incoming.senderId === currentUserId
          ? incoming.recipientId
          : incoming.senderId;
      const isPartnerMessage = incoming.senderId !== currentUserId;
      const isActivelyViewing = Boolean(
        activeContact && activeContact.accountId === partnerId && isTabVisible,
      );
      if (!trackMessageId(incoming.messageId)) return false;
      const known = conversationsRef.current.find((c) => c.partnerId === partnerId);
      const incomingTs = Date.parse(incoming.createdAt);
      // GET có thể đã tính tin này trước khi WebSocket giao sự kiện.
      if (known && incomingTs <= Date.parse(known.lastMessageAt)) {
        void refreshConversations({ silent: true });
        return false;
      }
      const clearedAt = clearedAtByPartner.get(partnerId);
      const pending = unreadDuringLoad.current;
      if (pending && isPartnerMessage && !isActivelyViewing) {
        const times = pending.get(partnerId) ?? [];
        times.push(incomingTs);
        pending.set(partnerId, times);
      }

      updateConversations((prev) => {
        const index = prev.findIndex((c) => c.partnerId === partnerId);
        if (index >= 0) {
          const existing = prev[index];
          const prevUnread = existing.unreadCount ?? 0;
          let nextUnread = prevUnread;
          if (isActivelyViewing) {
            nextUnread = 0;
          } else if (isPartnerMessage) {
            nextUnread = prevUnread + 1;
          }

          const updated: ChatConversationItem = {
            ...existing,
            conversationId: incoming.conversationId || existing.conversationId,
            lastMessage: incoming.message,
            lastMessageAt: incoming.createdAt,
            unreadCount: nextUnread,
          };
          const nextList = [...prev];
          if (index === 0) {
            nextList[0] = updated;
          } else {
            nextList.splice(index, 1);
            nextList.unshift(updated);
          }
          return nextList;
        }

        if (activeContact && activeContact.accountId === partnerId) {
          const newItem: ChatConversationItem = {
            conversationId: incoming.conversationId || incoming.messageId,
            partnerId: activeContact.accountId,
            partnerName: activeContact.fullName,
            partnerRole: activeContact.role,
            partnerDepartment: activeContact.departmentName || activeContact.department,
            lastMessage: incoming.message,
            lastMessageAt: incoming.createdAt,
            unreadCount: isPartnerMessage && !isActivelyViewing ? 1 : 0,
            partnerLastReadAt: null,
            clearedAt,
          };
          return [newItem, ...prev];
        }

        return prev;
      });

      if (!known && activeContact?.accountId !== partnerId) {
        refreshConversations({ silent: true });
      }

      return true;
    },
    [clearedAtByPartner, refreshConversations, trackMessageId, updateConversations],
  );

  const markLocalConversationRead = useCallback((partnerId: string, lastReadAt: string | null) => {
    if (!lastReadAt || !isAfterClear(lastReadAt, clearedAtByPartner.get(partnerId))) return;
    const current = conversationsRef.current.find((item) => item.partnerId === partnerId);
    if (!current?.unreadCount) return;
    if (needsUnreadRefresh(current, lastReadAt)) {
      // HTTP và WebSocket có thể cùng xác nhận một lần đọc.
      const key = `${partnerId}:${lastReadAt}`;
      if (pendingReadRefresh.current === key) return;
      pendingReadRefresh.current = key;
      void refreshConversations({ silent: true }).finally(() => {
        if (pendingReadRefresh.current === key) pendingReadRefresh.current = null;
      });
      return;
    }

    updateConversations((prev) => prev.map((item) =>
      item.partnerId === partnerId ? { ...item, unreadCount: 0 } : item,
    ));
  }, [clearedAtByPartner, refreshConversations, updateConversations]);

  const applyReadReceipt = useCallback(
    (receipt: ChatReadReceiptEvent, currentUserId: string) => {
      if (receipt.readerId === currentUserId) {
        markLocalConversationRead(receipt.partnerId, receipt.lastReadAt);
        return;
      }

      updateConversations((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          const matches =
            item.conversationId === receipt.conversationId ||
            item.partnerId === receipt.readerId;
          if (!matches) return item;

          const nextConversationId = receipt.conversationId || item.conversationId;

          const nextPartnerReadAt = maxIsoTimestamp(item.partnerLastReadAt, receipt.lastReadAt);
          if (
            nextPartnerReadAt === item.partnerLastReadAt &&
            nextConversationId === item.conversationId
          ) {
            return item;
          }

          changed = true;
          return {
            ...item,
            conversationId: nextConversationId,
            partnerLastReadAt: nextPartnerReadAt,
          };
        });

        return changed ? next : prev;
      });
    },
    [markLocalConversationRead, updateConversations],
  );

  const isLoading = enabled && (!hasLoadedOnce || isRefreshing);

  return {
    conversations,
    avatarRevision,
    isLoading,
    error,
    refreshConversations,
    updateOnNewMessage,
    applyReadReceipt,
    markLocalConversationRead,
    clearedAtByPartner,
    applyClear,
  };
}
