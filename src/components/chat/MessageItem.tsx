import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, CheckCheck, Loader2, RotateCcw, Trash2 } from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import type { ChatUiMessage } from "@/types/chat";

export type MessageDisplayStatus = "sending" | "sent" | "read" | "failed" | null;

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
  onRetry?: (clientMessageId: string) => void;
  onDelete?: (clientMessageId: string) => void;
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
  onRetry,
  onDelete,
}: MessageItemProps) {
  const shouldReduceMotion = useReducedMotion();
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
                ringGapSurface="mist"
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
                  Cố vấn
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
              className={`w-fit max-w-[82%] sm:max-w-[min(75%,560px)] px-3.5 py-2.5 text-[15px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[var(--radius-bubble)] bg-white text-[var(--ink-950)] border border-[var(--border-card-flat)] ${
                isGroupStart ? "rounded-tl-[var(--radius-bubble-tail)]" : "rounded-l-[var(--radius-xs)]"
              }`}
            >
              {message.message}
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

      <div className="flex w-full items-center justify-end gap-2">
        {!isGroupStart && formattedTime && (
          <span className="shrink-0 select-none text-[11.5px] text-[var(--ink-subtle)] tabular-nums opacity-0 transition-opacity duration-[120ms] group-hover/msg:opacity-100 group-focus-within/msg:opacity-100">
            {formattedTime}
          </span>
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
          {message.message}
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
