import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "framer-motion";

export const HOME_DECK_SECTIONS = [
  { id: "top", label: "Trang chủ", headerTone: "transparent" as const },
  { id: "kiem-chung", label: "Kiểm chứng", headerTone: "light" as const },
  { id: "quy-trinh", label: "Quy trình", headerTone: "light" as const },
  { id: "lien-he", label: "Liên hệ", headerTone: "dark" as const },
] as const;

export type HomeDeckSectionId = (typeof HOME_DECK_SECTIONS)[number]["id"];
export type DeckHeaderTone = (typeof HOME_DECK_SECTIONS)[number]["headerTone"];

export const DECK_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const LOCK_MS = 580;
const INERTIA_GAP_MS = 120;
const WHEEL_THRESHOLD = 24;

export interface DeckSlide {
  id: string;
  surfaceClassName: string;
  content: ReactNode;
}

interface FullPageDeckProps {
  slides: DeckSlide[];
  activeIndex: number;
  previousIndex: number | null;
  direction: 1 | -1;
  onNavigateIndex: (nextIndex: number) => void;
  isDeckMode: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

function canElementScrollVertically(
  element: Element | null,
  deltaY: number
): boolean {
  if (!element) return false;
  if (element.scrollHeight <= element.clientHeight + 6) return false;
  if (deltaY > 0) {
    return element.scrollTop + element.clientHeight < element.scrollHeight - 6;
  }
  return element.scrollTop > 6;
}

function hasScrollableChildInDirection(
  target: EventTarget | null,
  boundary: Element | null,
  deltaY: number
): boolean {
  let node: Element | null = target instanceof Element ? target : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 16
    ) {
      if (deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 4) {
        return true;
      }
      if (deltaY < 0 && node.scrollTop > 4) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Enables GPU full-screen page transitions on desktop viewports (>= 1024x660)
 * unless the user prefers reduced motion.
 */
export function useDesktopDeckMode(): boolean {
  const shouldReduceMotion = useReducedMotion();
  const [matchesViewport, setMatchesViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 660px)");
    const sync = () => setMatchesViewport(mq.matches);
    const rafId = window.requestAnimationFrame(sync);

    mq.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener("change", sync);
    };
  }, []);

  return matchesViewport && !shouldReduceMotion;
}

/**
 * Hardware-accelerated full-screen presentation deck with depth recession and slide elevation.
 * Automatically falls back to standard document scroll on mobile/tablet and reduced motion.
 */
export function FullPageDeck({
  slides,
  activeIndex,
  previousIndex,
  direction,
  onNavigateIndex,
  isDeckMode,
}: FullPageDeckProps) {
  const deckRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);

  const lockUntilRef = useRef(0);
  const lastWheelTimeRef = useRef(0);
  const lastAbsDeltaRef = useRef(0);
  const wheelAccRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);

  const activeIndexRef = useRef(activeIndex);
  const slideCountRef = useRef(slides.length);
  const navigateRef = useRef(onNavigateIndex);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    slideCountRef.current = slides.length;
    navigateRef.current = onNavigateIndex;
  }, [activeIndex, slides.length, onNavigateIndex]);

  useEffect(() => {
    if (!isDeckMode) return;
    const activeSlideEl = slideRefs.current[activeIndex];
    if (activeSlideEl && activeSlideEl.scrollTop !== 0) {
      activeSlideEl.scrollTop = 0;
    }
  }, [activeIndex, isDeckMode]);

  useEffect(() => {
    if (!isDeckMode) return;
    const deckEl = deckRef.current;
    if (!deckEl) return;

    const resetWheelAcc = () => {
      wheelAccRef.current = 0;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaY === 0) return;

      const current = activeIndexRef.current;
      const slideEl = slideRefs.current[current] ?? null;

      if (hasScrollableChildInDirection(e.target, slideEl ?? deckEl, e.deltaY)) {
        return;
      }
      if (canElementScrollVertically(slideEl, e.deltaY)) {
        return;
      }

      e.preventDefault();

      const now = performance.now();
      const absDelta = Math.abs(e.deltaY);
      const timeSinceLast = now - lastWheelTimeRef.current;
      const prevAbsDelta = lastAbsDeltaRef.current;

      lastWheelTimeRef.current = now;
      lastAbsDeltaRef.current = absDelta;

      if (now < lockUntilRef.current) {
        return;
      }

      // Suppress decaying trackpad momentum tail after lock expires unless a fresh impulse arrives
      if (timeSinceLast <= INERTIA_GAP_MS) {
        const isFreshImpulse = absDelta > prevAbsDelta + 10 && absDelta >= 28;
        if (!isFreshImpulse) {
          return;
        }
      }

      const stepDirection: 1 | -1 = e.deltaY > 0 ? 1 : -1;
      const total = slideCountRef.current;
      if (
        (current === 0 && stepDirection === -1) ||
        (current === total - 1 && stepDirection === 1)
      ) {
        resetWheelAcc();
        return;
      }

      wheelAccRef.current += e.deltaY;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccRef.current = 0;
        wheelResetTimerRef.current = null;
      }, 140);

      if (Math.abs(wheelAccRef.current) >= WHEEL_THRESHOLD) {
        resetWheelAcc();
        lockUntilRef.current = now + LOCK_MS;
        navigateRef.current(current + stepDirection);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableElement(e.target)) return;

      const current = activeIndexRef.current;
      const total = slideCountRef.current;

      if (e.key === "ArrowDown" || e.key === "PageDown") {
        if (current < total - 1) {
          e.preventDefault();
          lockUntilRef.current = performance.now() + LOCK_MS;
          navigateRef.current(current + 1);
        }
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        if (current > 0) {
          e.preventDefault();
          lockUntilRef.current = performance.now() + LOCK_MS;
          navigateRef.current(current - 1);
        }
      } else if (e.key === "Home") {
        e.preventDefault();
        lockUntilRef.current = performance.now() + LOCK_MS;
        navigateRef.current(0);
      } else if (e.key === "End") {
        e.preventDefault();
        lockUntilRef.current = performance.now() + LOCK_MS;
        navigateRef.current(total - 1);
      }
    };

    deckEl.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      deckEl.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
    };
  }, [isDeckMode]);

  if (!isDeckMode) {
    return (
      <>
        {slides.map((slide) => (
          <Fragment key={slide.id}>{slide.content}</Fragment>
        ))}
      </>
    );
  }

  return (
    <div
      ref={deckRef}
      className="relative h-dvh w-full overflow-hidden bg-[#F6F8FC]"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isPrevious = index === previousIndex;

        let target: { y: string; scale: number; opacity: number };
        let zIndex: number;
        let transition: Record<string, unknown>;

        if (isActive) {
          target = { y: "0%", scale: 1, opacity: 1 };
          zIndex = direction === 1 ? 20 : 10;
          transition =
            previousIndex === null
              ? { duration: 0 }
              : {
                  y: { duration: 0.78, ease: DECK_EASE },
                  scale: { duration: 0.78, ease: DECK_EASE },
                  opacity: { duration: 0.52, ease: DECK_EASE },
                };
        } else if (isPrevious) {
          if (direction === 1) {
            target = { y: "-10%", scale: 0.94, opacity: 0 };
            zIndex = 10;
            transition = {
              y: { duration: 0.78, ease: DECK_EASE },
              scale: { duration: 0.78, ease: DECK_EASE },
              opacity: { duration: 0.55, ease: DECK_EASE },
            };
          } else {
            target = { y: "100%", scale: 1, opacity: 1 };
            zIndex = 20;
            transition = {
              y: { duration: 0.76, ease: DECK_EASE },
            };
          }
        } else if (index < activeIndex) {
          target = { y: "-10%", scale: 0.94, opacity: 0 };
          zIndex = 1;
          transition = { duration: 0 };
        } else {
          target = { y: "100%", scale: 1, opacity: 1 };
          zIndex = 1;
          transition = { duration: 0 };
        }

        const elevationShadow =
          isActive && direction === 1 && activeIndex > 0
            ? "shadow-[0_-24px_60px_rgba(11,26,51,0.12)]"
            : "";

        return (
          <motion.div
            key={slide.id}
            ref={(node) => {
              slideRefs.current[index] = node;
            }}
            initial={false}
            animate={target}
            transition={transition}
            inert={!isActive}
            aria-hidden={!isActive}
            style={{ zIndex, willChange: "transform, opacity" }}
            className={`absolute inset-0 h-dvh w-full overflow-y-auto overscroll-contain ${slide.surfaceClassName} ${elevationShadow}`}
          >
            {slide.content}
          </motion.div>
        );
      })}
    </div>
  );
}
