import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";

interface DialogProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  drawer?: boolean;
  compact?: boolean;
}

export function AccountDialog({ title, children, onClose, busy, drawer, compact }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="user-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className={`w-full bg-white text-[var(--ink-950)] shadow-xl backdrop:bg-slate-950/30 motion-safe:animate-[doc-modal-panel-in_160ms_ease-out] ${
        drawer
          ? "my-0 ml-auto mr-0 h-dvh max-h-dvh max-w-md"
          : compact
            ? "m-auto max-h-[90dvh] max-w-[min(25rem,100vw-2rem)] rounded-2xl"
            : "m-auto max-h-[90dvh] max-w-[min(30rem,92vw)] rounded-2xl"
      }`}
    >
      <div className={compact ? "absolute right-1.5 top-1.5" : "flex items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-4"}>
        <h2 id="user-dialog-title" className={compact ? "sr-only" : "font-display text-lg font-semibold"}>{title}</h2>
        <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={onClose} aria-label="Đóng">
          <X className="size-5" />
        </Button>
      </div>
      <div className={compact ? "p-[18px] text-[15px] sm:px-6 sm:py-[22px]" : "p-5 text-[15px]"}>{children}</div>
    </dialog>
  );
}
