import { useEffect, useRef, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/icons/hugeicons";
import { FloatingPopover } from "@/components/documents/FloatingPopover";

interface DocumentBottomSheetProps {
  open: boolean;
  anchorRef?: RefObject<HTMLElement | null>;
  anchorEl?: HTMLElement | null;
  onClose: () => void;
  title?: string;
  align?: "left" | "right";
  widthClass?: string;
  ariaLabel?: string;
  children: ReactNode;
}

function subscribeMobileSheet(callback: () => void) {
  const media = window.matchMedia("(max-width: 639px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getMobileSheetSnapshot() {
  return window.matchMedia("(max-width: 639px)").matches;
}

/**
 * Renders a FloatingPopover anchored to `anchorRef` on desktop/tablet (`>= 640px`),
 * and a native-feeling bottom sheet on narrow mobile viewports (`< 640px`).
 */
export function DocumentBottomSheet({
  open,
  anchorRef,
  anchorEl,
  onClose,
  title,
  align = "left",
  widthClass = "w-64",
  ariaLabel,
  children,
}: DocumentBottomSheetProps) {
  const isMobileSheet = useSyncExternalStore(
    subscribeMobileSheet,
    getMobileSheetSnapshot,
    () => false
  );

  if (!open) return null;

  if (!isMobileSheet) {
    return (
      <FloatingPopover
        open={open}
        anchorRef={anchorRef}
        anchorEl={anchorEl}
        onClose={onClose}
        align={align}
        widthClass={widthClass}
        ariaLabel={ariaLabel ?? title}
      >
        {children}
      </FloatingPopover>
    );
  }

  return (
    <MobileBottomSheetPortal
      anchorRef={anchorRef}
      anchorEl={anchorEl}
      onClose={onClose}
      title={title}
      ariaLabel={ariaLabel ?? title}
    >
      {children}
    </MobileBottomSheetPortal>
  );
}

function MobileBottomSheetPortal({
  anchorRef,
  anchorEl,
  onClose,
  title,
  ariaLabel,
  children,
}: {
  anchorRef?: RefObject<HTMLElement | null>;
  anchorEl?: HTMLElement | null;
  onClose: () => void;
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        (anchorEl ?? anchorRef?.current)?.focus();
        return;
      }

      if (event.key !== "Tab" || !sheetRef.current) return;
      const focusable = Array.from(
        sheetRef.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href], [tabindex]")
      ).filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (active === (event.shiftKey ? first : last) || !sheetRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [anchorEl, anchorRef, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex flex-col justify-end bg-[#0F172A]/35 backdrop-blur-[1px]"
      onClick={() => {
        onClose();
        (anchorEl ?? anchorRef?.current)?.focus();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title || "Tùy chọn"}
    >
      <div
        ref={sheetRef}
        onClick={(event) => event.stopPropagation()}
        className="doc-thin-scrollbar max-h-[82dvh] w-full overflow-y-auto rounded-t-[14px] border-t border-[#E2E8F0] bg-white pb-[max(1rem,env(safe-area-inset-bottom))] text-[#0F172A] shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 py-3">
          <span className="truncate text-[14px] font-semibold text-[#0F172A]">
            {title || ariaLabel || "Tùy chọn"}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              onClose();
              (anchorEl ?? anchorRef?.current)?.focus();
            }}
            aria-label="Đóng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-2">{children}</div>
      </div>
    </div>,
    document.body
  );
}
