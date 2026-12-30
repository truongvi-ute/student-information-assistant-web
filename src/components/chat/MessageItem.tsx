import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, CheckCheck, Loader2, MoreHorizontal, RotateCcw, Trash2 } from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { ForwardedAiMessageCard } from "./ForwardedAiMessageCard";
import type { ChatUiMessage } from "@/types/chat";

export type MessageDisplayStatus = "sending" | "sent" | "read" | "failed" | null;

const RECALL_WINDOW_MS = 120_000;

interface MessageItemProps {
  message: ChatUiMessage;
  isMe: boolean;
  partnerName?: string;
  partnerRole?: "ADVISOR" | "STUDENT";
  partnerSeed?: string;
  partnerAvatarUrl?: string | null;
  compact?: boolean;
  deliveryState?: MessageDisplayStatus;
  isGroupStart?: boolean;
  isGroupEnd?: boolean;
  openMenuUpward?: boolean;
  onRetry?: (clientMessageId: string) => void;
  onDelete?: (clientMessageId: string) => void;
  onRequestHideForMe?: (message: ChatUiMessage) => void;
  onRequestRecall?: (message: ChatUiMessage) => void;
}

export function MessageItem({
  message,
  isMe,
  partnerName,
  partnerRole,
  partnerSeed,
  partnerAvatarUrl,
  compact = false,
  deliveryState = null,
  isGroupStart = true,
  openMenuUpward = true,
  onRetry,
  onDelete,
  onRequestHideForMe,
  onRequestRecall,
}: MessageItemProps) {
  const shouldReduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [canRecallInMenu, setCanRecallInMenu] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const handleToggleMenu = () => {
    const next = !menuOpen;
    if (next && onRequestRecall) {
      const createdMs = message.createdAt ? Date.parse(message.createdAt) : Number.NaN;
      setCanRecallInMenu(
        !Number.isNaN(createdMs) && Date.now() - createdMs <= RECALL_WINDOW_MS,
      );
    }
    setMenuOpen(next);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);
  const parsedDate = message.createdAt ? new Date(message.createdAt) : null;
  const formattedTime =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const isFailed = isMe && deliveryState === "failed";
  const isSending = isMe && deliveryState === "sending";
  const canActOnFailed = Boolean(message.clientMessageId);
  const canOpenMessageMenu =
    isMe &&
    !isFailed &&
    !isSending &&
    Boolean(message.messageId) &&
    !message.messageId.startsWith("temp:") &&
    Boolean(onRequestHideForMe || onRequestRecall);
  const hasForwardedContext =
    message.messageType === "FORWARDED_AI" && Boolean(message.forwardedContext);

  const spacingClass = isGroupStart ? "mt-5 first:mt-0" : "mt-[3px]";

  if (!isMe) {
    const resolvedName = partnerName || message.senderId;
    return (
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
        className={`group/msg flex w-full items-start ${spacingClass}`}
      >
        {!compact && (
          <div className="mr-2.5 sm:mr-3 flex w-8 sm:w-9 shrink-0 justify-center">
            {isGroupStart ? (
              <UserAvatar
                name={resolvedName}
                seed={partnerSeed || message.senderId}
                role={partnerRole}
                avatarUrl={partnerAvatarUrl}
                size="md"
                ringGapSurface="white"
                className="mt-0.5 h-8 w-8 text-[12px] sm:h-9 sm:w-9 sm:text-[14px]"
              />
            ) : (
              <div aria-hidden="true" className="w-8 sm:w-9" />
            )}
          </div>
        )}

        <div className="min-w-0 flex-1 flex flex-col items-start">
          {isGroupStart && (
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className="text-[13px] font-bold text-[var(--ink-950)]">
                {resolvedName}
              </span>
              {partnerRole === "ADVISOR" && (
                <span className="rounded-[var(--radius-xs)] bg-[var(--advisor-teal-bg)] px-1.5 py-0.5 text-[11.5px] font-semibold text-[var(--advisor-teal-text)]">
                  Tư vấn viên
                </span>
              )}
              {partnerRole === "STUDENT" && (
                <span className="rounded-[var(--radius-xs)] bg-[var(--avatar-sky-bg)] px-1.5 py-0.5 text-[11.5px] font-semibold text-[var(--avatar-sky-fg)]">
                  Sinh viên
                </span>
              )}
              {formattedTime && (
                <span className="text-[12px] text-[var(--ink-subtle)] tabular-nums">
                  · {formattedTime}
                </span>
              )}
            </div>
          )}

          <div className="flex w-full items-center gap-2">
            <div
              title={formattedTime || undefined}
              className={`w-fit max-w-[82%] sm:max-w-[min(75%,560px)] px-3.5 py-2.5 text-[15px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[var(--radius-bubble)] bg-[#F4F7FB] text-[var(--ink-950)] border border-[#E2E8F0] ${
                isGroupStart ? "rounded-tl-[var(--radius-bubble-tail)]" : "rounded-l-[var(--radius-xs)]"
              }`}
            >
              {hasForwardedContext && message.forwardedContext ? (
                <ForwardedAiMessageCard
                  message={message.message}
                  context={message.forwardedContext}
                  isMe={false}
                  compact={compact}
                />
              ) : (
                message.message
              )}
            </div>
            {!isGroupStart && formattedTime && (
              <span className="shrink-0 select-none text-[11.5px] text-[var(--ink-subtle)] tabular-nums opacity-0 transition-opacity duration-[120ms] group-hover/msg:opacity-100 group-focus-within/msg:opacity-100">
                {formattedTime}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
      className={`group/msg flex w-full flex-col items-end ${spacingClass}`}
    >
      {isGroupStart && (
        <div className="mb-1 flex items-center gap-1.5 text-[12px] text-[var(--ink-subtle)]">
          <span className="text-[13px] font-bold text-[var(--ink-950)]">Bạn</span>
          {formattedTime && <span className="tabular-nums">· {formattedTime}</span>}
        </div>
      )}

      <div
        ref={menuContainerRef}
        className="relative flex w-full items-center justify-end gap-1.5"
      >
        {!isGroupStart && formattedTime && (
          <span className="shrink-0 select-none text-[11.5px] text-[var(--ink-subtle)] tabular-nums opacity-0 transition-opacity duration-[120ms] group-hover/msg:opacity-100 group-focus-within/msg:opacity-100">
            {formattedTime}
          </span>
        )}
        {canOpenMessageMenu && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleToggleMenu}
              aria-label="Tùy chọn tin nhắn"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className={`flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-subtle)] transition-opacity duration-[120ms] hover:bg-[#E7EFFB] hover:text-[var(--ink-950)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer ${
                menuOpen
                  ? "opacity-100 bg-[#E7EFFB] text-[var(--ink-950)]"
                  : "opacity-80 sm:opacity-0 sm:group-hover/msg:opacity-100 sm:group-focus-within/msg:opacity-100"
              }`}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className={`absolute right-0 z-20 min-w-[168px] rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white py-1 [box-shadow:var(--shadow-floating)] ${
                  openMenuUpward ? "bottom-full mb-1" : "top-full mt-1"
                }`}
              >
                {canRecallInMenu && onRequestRecall && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestRecall(message);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Thu hồi</span>
                  </button>
                )}
                {onRequestHideForMe && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestHideForMe(message);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-950)] hover:bg-[#F4F7FB] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" aria-hidden="true" />
                    <span>Xóa ở phía tôi</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <div
          title={formattedTime || undefined}
          className={`w-fit max-w-[82%] sm:max-w-[min(75%,560px)] px-3.5 py-2.5 text-[15px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[var(--radius-bubble)] transition-opacity duration-[120ms] ${
            isFailed
              ? `bg-[var(--status-error-bg)] text-[var(--status-error-fg)] border border-[var(--status-error-fg)]/45 ${
                  isGroupStart ? "rounded-tr-[var(--radius-bubble-tail)]" : "rounded-r-[var(--radius-xs)]"
                }`
              : isSending
                ? `bg-[var(--cobalt-start)]/80 text-white ${
                    isGroupStart ? "rounded-tr-[var(--radius-bubble-tail)]" : "rounded-r-[var(--radius-xs)]"
                  }`
                : `bg-[var(--cobalt-start)] text-white ${
                    isGroupStart ? "rounded-tr-[var(--radius-bubble-tail)]" : "rounded-r-[var(--radius-xs)]"
                  }`
          }`}
        >
          {hasForwardedContext && message.forwardedContext ? (
            <ForwardedAiMessageCard
              message={message.message}
              context={message.forwardedContext}
              isMe={true}
              compact={compact}
            />
          ) : (
            message.message
          )}
        </div>
      </div>

      {deliveryState && (
        <div className="mt-1 px-0.5 flex flex-wrap items-center justify-end gap-2 text-[12px]">
          {deliveryState === "sending" && (
            <span className="inline-flex items-center gap-1 text-[var(--ink-subtle)]">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Đang gửi...</span>
            </span>
          )}

          {deliveryState === "sent" && (
            <span className="inline-flex items-center gap-1 text-[var(--ink-subtle)]">
              <Check className="w-3.5 h-3.5" />
              <span>Đã gửi</span>
            </span>
          )}

          {deliveryState === "read" && (
            <span className="inline-flex items-center gap-1 text-[var(--ink-subtle)]">
              <CheckCheck className="w-3.5 h-3.5 text-[var(--cobalt-start)]" />
              <span>Đã xem</span>
            </span>
          )}

          {deliveryState === "failed" && (
            <div className="inline-flex flex-wrap items-center gap-2 text-[var(--status-error-fg)]">
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{message.errorMessage || "Gửi thất bại"}</span>
              </span>

              {canActOnFailed && onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(message.clientMessageId!)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--cobalt-start)] hover:text-[var(--cobalt-hover)] underline underline-offset-2 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Gửi lại</span>
                </button>
              )}

              {canActOnFailed && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(message.clientMessageId!)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--ink-subtle)] hover:text-[var(--status-error-fg)] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Xóa</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
