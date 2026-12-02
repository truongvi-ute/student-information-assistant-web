import { useEffect, useState } from "react";
import { BotAvatar } from "@/components/shared/BotAvatar";

const RAG_STAGES = [
  "Đang phân tích câu hỏi học vụ...",
  "Đang truy xuất văn bản quy chế HCMUTE...",
  "Đang đối chiếu trích dẫn và tổng hợp câu trả lời...",
] as const;

/**
 * Calm 3-beat RAG progress status mounted only while `isSending` is active.
 */
export function RagThinkingIndicator() {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStageIndex(1), 1400);
    const t2 = window.setTimeout(() => setStageIndex(2), 3200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      <BotAvatar size={36} thinking className="mt-0.5 h-8 w-8 sm:h-9 sm:w-9" />
      <div className="min-w-0 flex-1 max-w-md rounded-[var(--radius-bubble)] rounded-tl-[var(--radius-bubble-tail)] border border-[var(--border-card-flat)] bg-white px-4 py-3">
        <p className="text-[13px] font-medium text-[var(--ink-950)]">
          {RAG_STAGES[stageIndex]}
        </p>
        <div
          aria-hidden="true"
          className="mt-2 h-[2px] w-full overflow-hidden rounded-[var(--radius-xs)] bg-[var(--border-row)]"
        >
          <div className="rag-shimmer-bar h-full w-2/5 rounded-[var(--radius-xs)] bg-[var(--cobalt-start)]" />
        </div>
      </div>
    </div>
  );
}
