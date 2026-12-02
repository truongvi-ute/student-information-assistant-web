import { useState } from "react";
import { Bot } from "@/components/icons/hugeicons";
import type { ForwardedAiContext } from "@/types/chat";

const DEFAULT_FORWARD_LABEL = "Đã chuyển tiếp câu trả lời từ Trợ lý AI";
const ANSWER_PREVIEW_LIMIT = 240;

interface ForwardedAiMessageCardProps {
  message: string;
  context: ForwardedAiContext;
  isMe: boolean;
  compact?: boolean;
}

export function ForwardedAiMessageCard({
  message,
  context,
  isMe,
  compact = false,
}: ForwardedAiMessageCardProps) {
  const [expanded, setExpanded] = useState(false);

  const trimmedNote = message.trim();
  const hasCustomNote = Boolean(trimmedNote) && trimmedNote !== DEFAULT_FORWARD_LABEL;
  const isLongAnswer = context.answer.length > ANSWER_PREVIEW_LIMIT;
  const displayedAnswer =
    isLongAnswer && !expanded
      ? `${context.answer.slice(0, ANSWER_PREVIEW_LIMIT).trimEnd()}…`
      : context.answer;

  return (
    <div className={compact ? "space-y-2 text-[13.5px]" : "space-y-2.5 text-[14px]"}>
      {hasCustomNote && (
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere] leading-[1.5]">
          {trimmedNote}
        </p>
      )}

      <div
        className={`rounded-[var(--radius-sm)] border p-2.5 sm:p-3 space-y-2 ${
          isMe
            ? "border-white/25 bg-white/12 text-white"
            : "border-[#DCE4F0] bg-white text-[var(--ink-950)]"
        }`}
      >
        <div
          className={`flex items-center gap-1.5 text-[11.5px] font-semibold ${
            isMe ? "text-white/90" : "text-[#0E4DA4]"
          }`}
        >
          <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Chuyển tiếp từ Trợ lý AI</span>
        </div>

        <div
          className={`rounded-[var(--radius-xs)] px-2.5 py-2 ${
            isMe ? "bg-white/10" : "bg-[#F4F7FB]"
          }`}
        >
          <p
            className={`text-[11px] font-semibold uppercase tracking-wide ${
              isMe ? "text-white/75" : "text-[var(--ink-subtle)]"
            }`}
          >
            Câu hỏi sinh viên
          </p>
          <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-[13px] leading-[1.45]">
            {context.question}
          </p>
        </div>

        <div>
          <p
            className={`text-[11px] font-semibold uppercase tracking-wide ${
              isMe ? "text-white/75" : "text-[var(--ink-subtle)]"
            }`}
          >
            Trả lời của AI
          </p>
          <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-[13px] leading-[1.5]">
            {displayedAnswer}
          </p>
          {isLongAnswer && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className={`mt-1 text-[12px] font-semibold underline underline-offset-2 cursor-pointer ${
                isMe
                  ? "text-white/90 hover:text-white"
                  : "text-[#0E4DA4] hover:text-[#0B3C82]"
              }`}
            >
              {expanded ? "Thu gọn" : "Xem thêm"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
