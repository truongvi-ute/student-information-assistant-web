import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ApiClientError } from "@/lib/api/api-error";
import { UserAvatar } from "@/components/shared/UserAvatar";
import type { ChatContact, ChatUiMessage } from "@/types/chat";
import { MessageItem, type MessageDisplayStatus } from "./MessageItem";
import { ChatEmptyState } from "./ChatEmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function formatMessageActionError(err: unknown, mode: "hide" | "recall"): string {
  if (err instanceof ApiClientError) {
    if (err.status === 0) {
      return "Mất kết nối máy chủ. Vui lòng kiểm tra lại mạng và thử lại.";
    }
    if (mode === "recall" && err.error?.code === "RECALL_WINDOW_EXPIRED") {
      return "Đã quá 2 phút nên không thể thu hồi tin nhắn này.";
    }
    if (err.status === 404) {
      return "Tin nhắn không còn tồn tại hoặc đã bị thu hồi trước đó.";
    }
    if (err.status === 403) {
      return "Bạn không có quyền thực hiện thao tác trên tin nhắn này.";
    }
  }
  return mode === "recall"
    ? "Không thể thu hồi tin nhắn. Vui lòng thử lại."
    : "Không thể xóa tin nhắn ở phía bạn. Vui lòng thử lại.";
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const GROUP_TIME_WINDOW_MS = 5 * 60 * 1000;

function getDateKey(isoString?: string) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDivider(isoString?: string) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "Hôm nay";
  if (diffDays === 1) return "Hôm qua";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

interface AdvisorIntroCardProps {
  contact: ChatContact;
}

function AdvisorIntroCard({ contact }: AdvisorIntroCardProps) {
  const department = contact.departmentName || contact.department;
  return (
    <div className="mx-auto mb-5 mt-2 flex w-full max-w-[360px] flex-col items-center rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white px-5 py-5 text-center">
      <UserAvatar
        name={contact.fullName}
        seed={contact.accountId}
        role="ADVISOR"
        avatarUrl={contact.avatarUrl}
        size="xl"
      />
      <p className="mt-3 font-display text-[15px] font-bold text-[var(--ink-950)]">
        {contact.fullName}
      </p>
      <span className="mt-1.5 inline-flex rounded-[var(--radius-xs)] bg-[var(--advisor-teal-bg)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--advisor-teal-text)]">
        Cố vấn học tập
      </span>
      {department ? (
        <p className="mt-1.5 text-[13px] text-[var(--ink-subtle)]">{department}</p>
      ) : null}
    </div>
  );
}

interface MessageListProps {
  messages: ChatUiMessage[];
  currentUserId: string;
  userRole?: "STUDENT" | "ADVISOR";
  selectedContact: ChatContact | null;
  partnerLastReadAt?: string | null;
  compact?: boolean;
  hasOlder?: boolean;
  isHistoryLoading?: boolean;
  historyError?: string | null;
  onRetryHistory?: () => void;
  onLoadOlder?: () => void;
  onRetryMessage?: (clientMessageId: string) => void;
  onDeleteFailedMessage?: (clientMessageId: string) => void;
  onHideMessage?: (messageId: string) => Promise<void>;
  onRecallMessage?: (messageId: string) => Promise<void>;
}

export function MessageList({
  messages,
  currentUserId,
  userRole = "STUDENT",
  selectedContact,
  partnerLastReadAt = null,
  compact = false,
  hasOlder = false,
  isHistoryLoading = false,
  historyError = null,
  onRetryHistory,
  onLoadOlder,
  onRetryMessage,
  onDeleteFailedMessage,
  onHideMessage,
  onRecallMessage,
}: MessageListProps) {
  const [pendingAction, setPendingAction] = useState<{
    mode: "hide" | "recall";
    message: ChatUiMessage;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isRecallExpiredError, setIsRecallExpiredError] = useState(false);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  const handleCloseActionModal = () => {
    if (isSubmittingAction) return;
    setPendingAction(null);
    setActionError(null);
    setIsRecallExpiredError(false);
  };

  const handleConfirmAction = async (overrideMode?: "hide" | "recall") => {
    if (!pendingAction?.message.messageId || isSubmittingAction) return;
    const mode = overrideMode ?? pendingAction.mode;
    const messageId = pendingAction.message.messageId;
    setIsSubmittingAction(true);
    setActionError(null);
    setIsRecallExpiredError(false);
    try {
      if (mode === "recall") {
        if (!onRecallMessage) return;
        await onRecallMessage(messageId);
      } else {
        if (!onHideMessage) return;
        await onHideMessage(messageId);
      }
      setPendingAction(null);
    } catch (err: unknown) {
      if (
        mode === "recall" &&
        err instanceof ApiClientError &&
        err.error?.code === "RECALL_WINDOW_EXPIRED"
      ) {
        setIsRecallExpiredError(true);
      }
      setActionError(formatMessageActionError(err, mode));
    } finally {
      setIsSubmittingAction(false);
    }
  };
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevContactIdRef = useRef<string | null>(null);
  const prevMessageCountRef = useRef(0);
  const prevLastKeyRef = useRef<string | undefined>(undefined);
  const prependAnchorRef = useRef<{ height: number; top: number; count: number } | null>(null);

  const selectedPartnerId = selectedContact?.accountId ?? null;

  const conversationMessages = useMemo(
    () =>
      selectedPartnerId
        ? messages.filter(
            (m) =>
              (m.senderId === currentUserId && m.recipientId === selectedPartnerId) ||
              (m.senderId === selectedPartnerId && m.recipientId === currentUserId),
          )
        : [],
    [currentUserId, messages, selectedPartnerId],
  );

  const lastMessage = conversationMessages.at(-1);
  const lastMessageKey = lastMessage
    ? lastMessage.clientMessageId || lastMessage.messageId
    : undefined;

  let lastConfirmedOwnMsgId: string | undefined;
  for (let i = conversationMessages.length - 1; i >= 0; i--) {
    const m = conversationMessages[i];
    if (
      m.senderId === currentUserId &&
      !m.messageId.startsWith("temp:") &&
      m.deliveryStatus !== "sending" &&
      m.deliveryStatus !== "failed"
    ) {
      lastConfirmedOwnMsgId = m.messageId;
      break;
    }
  }

  const partnerReadTs = partnerLastReadAt ? Date.parse(partnerLastReadAt) : Number.NaN;

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    const contactChanged = prevContactIdRef.current !== selectedPartnerId;
    const prevCount = prevMessageCountRef.current;
    const prevLastKey = prevLastKeyRef.current;

    if (contactChanged) {
      prevContactIdRef.current = selectedPartnerId;
      prependAnchorRef.current = null;
      if (container && conversationMessages.length > 0) {
        container.scrollTop = container.scrollHeight;
      }
      prevMessageCountRef.current = conversationMessages.length;
      prevLastKeyRef.current = lastMessageKey;
      return;
    }

    const snap = prependAnchorRef.current;
    if (snap) {
      if (conversationMessages.length > snap.count) {
        prependAnchorRef.current = null;
        if (container) {
          container.scrollTop = snap.top + (container.scrollHeight - snap.height);
        }
        prevMessageCountRef.current = conversationMessages.length;
        prevLastKeyRef.current = lastMessageKey;
        return;
      }
      if (!isHistoryLoading) {
        prependAnchorRef.current = null;
      }
    }

    if (prevCount === 0 && conversationMessages.length > 0) {
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    } else if (
      conversationMessages.length > prevCount &&
      lastMessageKey &&
      lastMessageKey !== prevLastKey
    ) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }

    prevMessageCountRef.current = conversationMessages.length;
    prevLastKeyRef.current = lastMessageKey;
  }, [conversationMessages.length, isHistoryLoading, lastMessageKey, selectedPartnerId]);

  const handleLoadOlderClick = () => {
    const container = containerRef.current;
    if (container) {
      prependAnchorRef.current = {
        height: container.scrollHeight,
        top: container.scrollTop,
        count: conversationMessages.length,
      };
    }
    onLoadOlder?.();
  };

  const showAdvisorIntro =
    !compact &&
    !hasOlder &&
    Boolean(selectedContact) &&
    selectedContact?.role === "ADVISOR" &&
    Boolean(selectedContact?.fullName?.trim());

  if (!selectedContact) {
    return <ChatEmptyState hasSelectedContact={false} userRole={userRole} />;
  }

  if (conversationMessages.length === 0) {
    if (isHistoryLoading) {
      return (
        <div
          aria-label="Đang tải lịch sử tin nhắn"
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
        >
          <div className="max-w-4xl mx-auto w-full space-y-4">
            <div className="flex flex-col items-start gap-1.5">
              <Skeleton className="h-3 w-20 bg-[#D3DFF0]" />
              <Skeleton className="h-11 w-56 rounded-[var(--radius-bubble)] rounded-tl-[var(--radius-bubble-tail)] bg-white/90 border border-[var(--border-card-flat)]" />
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Skeleton className="h-3 w-16 bg-[#D3DFF0]" />
              <Skeleton className="h-14 w-64 rounded-[var(--radius-bubble)] rounded-tr-[var(--radius-bubble-tail)] bg-[#D9E7FB]" />
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <Skeleton className="h-3 w-24 bg-[#D3DFF0]" />
              <Skeleton className="h-10 w-44 rounded-[var(--radius-bubble)] rounded-tl-[var(--radius-bubble-tail)] bg-white/90 border border-[var(--border-card-flat)]" />
            </div>
          </div>
        </div>
      );
    }

    if (historyError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center px-4 text-center gap-3">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white px-6 py-5 space-y-3">
            <p className="text-sm text-[var(--status-error-fg)]">{historyError}</p>
            {onRetryHistory && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryHistory}
                className="rounded-[var(--radius-sm)] border-[var(--border-card-flat)] text-[var(--cobalt-start)] hover:bg-[#E7EFFB]"
              >
                Thử lại
              </Button>
            )}
          </div>
        </div>
      );
    }

    if (showAdvisorIntro) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <AdvisorIntroCard contact={selectedContact} />
          <p className="text-xs text-[var(--ink-subtle)]">
            Gửi tin nhắn bên dưới để bắt đầu trao đổi.
          </p>
        </div>
      );
    }

    return (
      <ChatEmptyState
        hasSelectedContact={true}
        contactName={selectedContact.fullName}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      role="log"
      aria-live="polite"
      aria-label="Danh sách tin nhắn"
      className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
    >
      <div className="max-w-4xl mx-auto w-full">
        {historyError && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]"
          >
            <span>{historyError}</span>
            {onRetryHistory && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryHistory}
                className="h-7 rounded-[var(--radius-sm)] border-[#FCA5A5] bg-white px-2.5 text-xs text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                Thử lại
              </Button>
            )}
          </div>
        )}
        {hasOlder && (
          <div className="flex justify-center my-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLoadOlderClick}
              disabled={isHistoryLoading}
              className="text-xs h-8 rounded-[var(--radius-sm)] border-[var(--border-card-flat)] bg-white text-[var(--cobalt-start)] hover:bg-[#E7EFFB]"
            >
              {isHistoryLoading ? "Đang tải tin nhắn cũ..." : "Tải thêm tin nhắn cũ"}
            </Button>
          </div>
        )}

        {showAdvisorIntro && <AdvisorIntroCard contact={selectedContact} />}

        {conversationMessages.map((msg, index) => {
          const isMe = msg.senderId === currentUserId;
          let deliveryState: MessageDisplayStatus = null;

          if (isMe) {
            if (msg.deliveryStatus === "sending" || msg.deliveryStatus === "failed") {
              deliveryState = msg.deliveryStatus;
            } else if (msg.messageId === lastConfirmedOwnMsgId) {
              const msgTs = Date.parse(msg.createdAt);
              const isRead =
                !Number.isNaN(partnerReadTs) &&
                !Number.isNaN(msgTs) &&
                msgTs <= partnerReadTs;
              deliveryState = isRead ? "read" : "sent";
            }
          }

          const prevMsg = index > 0 ? conversationMessages[index - 1] : null;
          const nextMsg =
            index < conversationMessages.length - 1 ? conversationMessages[index + 1] : null;

          const dateKey = getDateKey(msg.createdAt);
          const prevDateKey = prevMsg ? getDateKey(prevMsg.createdAt) : "";
          const nextDateKey = nextMsg ? getDateKey(nextMsg.createdAt) : "";
          const showDateDivider = Boolean(dateKey) && dateKey !== prevDateKey;
          const dateLabel = showDateDivider ? formatDateDivider(msg.createdAt) : "";

          const msgTs = msg.createdAt ? Date.parse(msg.createdAt) : Number.NaN;
          const prevTs = prevMsg?.createdAt ? Date.parse(prevMsg.createdAt) : Number.NaN;
          const nextTs = nextMsg?.createdAt ? Date.parse(nextMsg.createdAt) : Number.NaN;

          const prevWithinWindow =
            !Number.isNaN(msgTs) && !Number.isNaN(prevTs) && msgTs - prevTs <= GROUP_TIME_WINDOW_MS;
          const nextWithinWindow =
            !Number.isNaN(msgTs) && !Number.isNaN(nextTs) && nextTs - msgTs <= GROUP_TIME_WINDOW_MS;

          const isGroupStart =
            !prevMsg || showDateDivider || prevMsg.senderId !== msg.senderId || !prevWithinWindow;
          const isGroupEnd =
            !nextMsg ||
            (Boolean(nextDateKey) && nextDateKey !== dateKey) ||
            nextMsg.senderId !== msg.senderId ||
            !nextWithinWindow;

          return (
            <Fragment key={msg.clientMessageId || msg.messageId}>
              {showDateDivider && dateLabel && (
                <div className="my-5 flex items-center gap-3">
                  <div aria-hidden="true" className="h-px flex-1 bg-[#C9D6EA]" />
                  <span className="shrink-0 text-[12px] font-semibold text-[var(--ink-subtle)] tabular-nums">
                    {dateLabel}
                  </span>
                  <div aria-hidden="true" className="h-px flex-1 bg-[#C9D6EA]" />
                </div>
              )}
              <MessageItem
                message={msg}
                isMe={isMe}
                partnerName={selectedContact.fullName}
                partnerRole={selectedContact.role}
                partnerSeed={selectedContact.accountId}
                partnerAvatarUrl={selectedContact.avatarUrl}
                compact={compact}
                deliveryState={deliveryState}
                isGroupStart={isGroupStart}
                isGroupEnd={isGroupEnd}
                openMenuUpward={index > 0}
                onRetry={onRetryMessage}
                onDelete={onDeleteFailedMessage}
                onRequestHideForMe={
                  onHideMessage
                    ? (target) => {
                        setActionError(null);
                        setIsRecallExpiredError(false);
                        setPendingAction({ mode: "hide", message: target });
                      }
                    : undefined
                }
                onRequestRecall={
                  onRecallMessage
                    ? (target) => {
                        setActionError(null);
                        setIsRecallExpiredError(false);
                        setPendingAction({ mode: "recall", message: target });
                      }
                    : undefined
                }
              />
            </Fragment>
          );
        })}

        <div ref={endRef} />
      </div>

      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            pendingAction.mode === "recall"
              ? "Thu hồi tin nhắn"
              : "Xóa tin nhắn ở phía tôi"
          }
          onClick={handleCloseActionModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--modal-overlay)] p-4 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[var(--radius-md)] border border-[var(--border-card-flat)] border-t-2 border-t-[var(--navy-950)] bg-white p-5 [box-shadow:var(--shadow-floating)]"
          >
            <h3 className="font-display text-[15px] font-bold text-[#0B1A33]">
              {pendingAction.mode === "recall"
                ? "Thu hồi tin nhắn này?"
                : "Xóa tin nhắn ở phía tôi?"}
            </h3>
            <p className="mt-2 text-[13.5px] leading-[1.5] text-[#4E617D]">
              {pendingAction.mode === "recall"
                ? "Tin nhắn sẽ bị xóa hoàn toàn ở cả hai phía và không thể khôi phục."
                : "Tin nhắn này chỉ biến mất ở phía bạn. Người nhận vẫn có thể xem bình thường."}
            </p>
            {actionError && (
              <p className="mt-3 rounded-[var(--radius-sm)] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12.5px] text-[#B91C1C]">
                {actionError}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCloseActionModal}
                disabled={isSubmittingAction}
              >
                Hủy
              </Button>
              {isRecallExpiredError && onHideMessage ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleConfirmAction("hide")}
                  disabled={isSubmittingAction}
                >
                  {isSubmittingAction ? "Đang xóa..." : "Xóa ở phía tôi"}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleConfirmAction()}
                  disabled={isSubmittingAction}
                  className="bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                >
                  {isSubmittingAction
                    ? "Đang xử lý..."
                    : pendingAction.mode === "recall"
                      ? "Thu hồi"
                      : "Xóa ở phía tôi"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
