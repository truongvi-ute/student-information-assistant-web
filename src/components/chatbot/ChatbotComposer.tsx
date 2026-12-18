import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { useChatbot } from "@/contexts/ChatbotContext";
import { ArrowUp, Loader2 } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";

export function ChatbotComposer() {
  const {
    draft,
    setDraft,
    sendQuestion,
    canUseChatbot,
    isLoadingMessages,
    isSending,
    authPromptReason,
    guestSession,
    composerFocusNonce,
  } = useChatbot();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isDisabled = !canUseChatbot || isSending;
  const trimmed = draft.trim();
  const canSend = !isDisabled && !isLoadingMessages && trimmed.length > 0;

  useEffect(() => {
    if (composerFocusNonce === 0 || isDisabled) return;
    const frame = window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [composerFocusNonce, isDisabled]);

  useEffect(() => {
    if (isDisabled) return;

    const handleSlashShortcut = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey ||
        event.defaultPrevented || event.isComposing
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const input = textareaRef.current;
      if (!input || document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return;
      event.preventDefault();
      input.focus();
    };

    window.addEventListener("keydown", handleSlashShortcut);
    return () => window.removeEventListener("keydown", handleSlashShortcut);
  }, [isDisabled]);

  const placeholder =
    authPromptReason === "guest"
      ? guestSession.isLoading
        ? "Đang khởi tạo phiên khách..."
        : guestSession.remainingTurns <= 0
          ? `Bạn đã dùng hết ${guestSession.maxTurns} lượt hỏi cho khách. Vui lòng đăng nhập để tiếp tục...`
          : isSending
            ? "Đang chờ trợ lý AI phản hồi..."
            : `Nhập câu hỏi của bạn (còn ${guestSession.remainingTurns}/${guestSession.maxTurns} lượt)...`
      : authPromptReason === "non-student"
        ? "Chức năng Trợ lý AI chỉ dành cho Sinh viên..."
        : isSending
          ? "Đang chờ trợ lý AI phản hồi..."
          : "Nhập câu hỏi học vụ của bạn tại đây...";

  const submitCurrentQuestion = () => {
    if (!canSend) return;
    if (textareaRef.current) {
      textareaRef.current.style.height = "40px";
    }
    void sendQuestion(trimmed);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitCurrentQuestion();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitCurrentQuestion();
    }
  };

  const handleTextChange = (nextValue: string) => {
    setDraft(nextValue);
    const el = textareaRef.current;
    if (el) {
      el.style.height = "40px";
      el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
    }
  };

  return (
    <div className="shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-4xl flex-col gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-input)] bg-white p-1.5 transition-[border-color,box-shadow] duration-[120ms] focus-within:border-[var(--cobalt-start)] focus-within:shadow-[inset_0_0_0_1px_var(--cobalt-start)]"
      >
        <div className="flex w-full items-end gap-2">
          <textarea
            ref={textareaRef}
            aria-label="Câu hỏi cho Chatbot"
            aria-keyshortcuts="/"
            placeholder={placeholder}
            value={draft}
            disabled={isDisabled}
            onChange={(event) => handleTextChange(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            maxLength={2000}
            className={`min-h-10 max-h-28 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-[15px] leading-6 text-[var(--ink-950)] outline-none placeholder:text-[var(--ink-subtle)] disabled:cursor-not-allowed disabled:opacity-60 ${
              draft.length === 0 ? "overflow-hidden" : "overflow-y-auto"
            }`}
          />
          {draft.length >= 1500 && (
            <span className="mb-2 text-[12px] font-medium text-[var(--ink-muted-hero)] tabular-nums">
              {draft.length}/2000
            </span>
          )}
          <Button
            type="submit"
            size="icon"
            disabled={!canSend}
            aria-label="Gửi câu hỏi"
            className="my-0.5 h-9 w-9 shrink-0 rounded-[var(--radius-sm)] bg-[var(--cobalt-start)] text-white shadow-none hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] disabled:bg-[var(--btn-disabled-bg)] disabled:text-[var(--btn-disabled-fg)] disabled:opacity-100"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </Button>
        </div>
      </form>
      {!isDisabled && (
        <p className="mx-auto mt-1.5 hidden max-w-4xl text-xs text-[var(--ink-subtle)] sm:block">
          Nhấn <kbd className="font-semibold">/</kbd> để nhập nhanh
        </p>
      )}
    </div>
  );
}
