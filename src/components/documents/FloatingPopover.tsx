import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

interface FloatingPopoverProps {
  open: boolean;
  anchorRef?: RefObject<HTMLElement | null>;
  anchorEl?: HTMLElement | null;
  onClose: () => void;
  align?: "left" | "right";
  widthClass?: string;
  ariaLabel?: string;
  children: ReactNode;
}

export function FloatingPopover(props: FloatingPopoverProps) {
  if (!props.open || typeof document === "undefined") {
    return null;
  }

  return <FloatingPopoverContent {...props} />;
}

function FloatingPopoverContent({
  anchorRef,
  anchorEl,
  onClose,
  align = "left",
  widthClass = "w-64",
  ariaLabel,
  children,
}: FloatingPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updatePosition = () => {
      const anchor = anchorEl ?? anchorRef?.current ?? null;
      const panel = panelRef.current;
      if (!anchor || !panel) return;

      const anchorRect = anchor.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const margin = 8;
      const gap = 6;

      let top = anchorRect.bottom + gap;
      if (top + panelRect.height > window.innerHeight - margin) {
        const flippedTop = anchorRect.top - panelRect.height - gap;
        if (flippedTop >= margin) {
          top = flippedTop;
        } else {
          top = Math.max(margin, window.innerHeight - panelRect.height - margin);
        }
      }

      let left =
        align === "right" ? anchorRect.right - panelRect.width : anchorRect.left;
      if (left + panelRect.width > window.innerWidth - margin) {
        left = window.innerWidth - panelRect.width - margin;
      }
      if (left < margin) {
        left = margin;
      }

      setCoords({ top, left, ready: true });
    };

    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [align, anchorEl, anchorRef]);

  useEffect(() => {
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const anchor = anchorEl ?? anchorRef?.current ?? null;
      if (panelRef.current?.contains(target)) return;
      if (anchor?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        (anchorEl ?? anchorRef?.current)?.focus();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [onClose, anchorEl, anchorRef]);

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={ariaLabel}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        visibility: coords.ready ? "visible" : "hidden",
      }}
      className={`doc-thin-scrollbar fixed z-[70] max-h-[min(560px,calc(100dvh-24px))] max-w-[calc(100vw-16px)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white text-[var(--ink-950)] [box-shadow:var(--shadow-floating)] ${widthClass}`}
    >
      {children}
    </div>,
    document.body
  );
}
