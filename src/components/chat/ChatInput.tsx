import React, { useState, useRef, useEffect } from "react";
import { ArrowUp } from "@/components/icons/hugeicons";

interface ChatInputProps {
  onSend: (message: string) => boolean;
  disabled?: boolean;
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  autoFocus?: boolean;
  compact?: boolean;
}

export function ChatInput({
  onSend,
  disabled = false,
  placeholder = "Nhập tin nhắn...",
  value,
  onChange,
  autoFocus = true,
  compact = false,
}: ChatInputProps) {
  const [internalText, setInternalText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const isControlled = value !== undefined;
  const text = isControlled ? value : internalText;

  const updateText = (next: string) => {
    if (!isControlled) {
      setInternalText(next);
    }
    onChange?.(next);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || disabled) return;

    const sent = onSend(text.trim());
    if (sent) {
      updateText("");
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  useEffect(() => {
    if (!disabled && autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus, disabled]);

  const canSend = !disabled && text.trim().length > 0;

  return (
    <div
      className={`shrink-0 ${
        compact
          ? "px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          : "px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6"
      }`}
    >
      <form
        onSubmit={handleSubmit}
        className={`max-w-4xl mx-auto w-full relative flex items-center bg-white border border-[var(--border-input)] rounded-[var(--radius-md)] p-1.5 transition-[border-color,box-shadow] duration-[120ms] focus-within:border-[var(--cobalt-start)] focus-within:shadow-[inset_0_0_0_1px_var(--cobalt-start)] ${
          compact ? "gap-1.5" : "gap-2"
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => updateText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          className={`flex-1 min-w-0 bg-transparent border-0 outline-none text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] disabled:cursor-not-allowed disabled:opacity-50 ${
            compact
              ? "min-h-9 px-2.5 py-1.5 text-[14px] leading-5"
              : "min-h-10 px-3 py-2 text-[15px] leading-6"
          }`}
        />

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Gửi tin nhắn"
          className={`h-9 w-9 ${compact ? "" : "my-0.5"} rounded-[var(--radius-sm)] flex items-center justify-center transition-colors duration-[120ms] shrink-0 ${
            canSend
              ? "bg-[var(--cobalt-start)] hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] text-white cursor-pointer"
              : "bg-[var(--btn-disabled-bg)] text-[var(--btn-disabled-fg)] cursor-not-allowed"
          }`}
        >
          <ArrowUp className="w-4 h-4 stroke-[2.5]" />
        </button>
      </form>
    </div>
  );
}
