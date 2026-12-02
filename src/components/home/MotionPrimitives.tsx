import { useRef, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";

export const STUDIO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface ParallaxBackdropProps {
  children: ReactNode;
  foreground: ReactNode;
  className?: string;
  id?: string;
  snapSection?: string;
  deckMode?: boolean;
  isActiveSlide?: boolean;
}

const DECK_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Hero canvas with calibrated scroll-linked or deck-linked depth separation
 * between sky foreground and HCMUTE backdrop.
 * Renders visibly at rest (`opacity: 1`) and disables transforms under prefers-reduced-motion.
 */
export function HeroDepthStage({
  children,
  foreground,
  className = "",
  id,
  snapSection,
  deckMode = false,
  isActiveSlide = true,
}: ParallaxBackdropProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const backdropY = useTransform(scrollYProgress, [0, 1], [0, 64]);
  const backdropScale = useTransform(scrollYProgress, [0, 1], [1, 1.045]);
  const foregroundY = useTransform(scrollYProgress, [0, 1], [0, -24]);

  const deckBackdropAnimate = isActiveSlide
    ? { y: 0, scale: 1 }
    : { y: 20, scale: 1.06 };

  return (
    <section
      ref={containerRef}
      id={id}
      data-snap-section={snapSection}
      className={className}
    >
      <motion.div
        style={
          shouldReduceMotion || deckMode
            ? { willChange: shouldReduceMotion ? undefined : "transform" }
            : { y: backdropY, scale: backdropScale, willChange: "transform" }
        }
        animate={!shouldReduceMotion && deckMode ? deckBackdropAnimate : undefined}
        transition={
          deckMode
            ? { duration: shouldReduceMotion ? 0 : 0.78, ease: DECK_EASE }
            : undefined
        }
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] sm:inset-0 sm:h-full"
        aria-hidden="true"
      >
        {children}
      </motion.div>

      <motion.div
        style={
          shouldReduceMotion || deckMode
            ? undefined
            : { y: foregroundY, willChange: "transform" }
        }
        initial={shouldReduceMotion ? false : { y: 12 }}
        animate={{ y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.42, ease: STUDIO_EASE }}
        className="relative z-10"
      >
        {foreground}
      </motion.div>
    </section>
  );
}

interface LivingFolioSheetProps {
  sheetKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * 2.5D layered regulation sheet originating from the left binding spine.
 * Settles at flat `transform: none` at rest so Vietnamese diacritics remain sharp.
 */
export function LivingFolioSheet({
  sheetKey,
  children,
  className = "",
}: LivingFolioSheetProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="perspective-stage relative min-[860px]:col-span-5">
      {/* Stacked background folio sheets conveying multi-document depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute inset-y-4 -right-2 left-4 rounded-xl border border-[#DCE4F0] bg-[#EEF3FA]/70 translate-x-1.5"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute inset-y-2 -right-1 left-2 rounded-xl border border-[#DCE4F0] bg-white/80 translate-x-0.5"
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={sheetKey}
          initial={
            shouldReduceMotion
              ? false
              : { opacity: 0.78, x: -10, rotateY: -4 }
          }
          animate={{ opacity: 1, x: 0, rotateY: 0 }}
          exit={
            shouldReduceMotion
              ? undefined
              : { opacity: 0.4, x: 6 }
          }
          transition={{
            duration: shouldReduceMotion ? 0 : 0.24,
            ease: STUDIO_EASE,
          }}
          style={{ transformOrigin: "left center" }}
          className={`relative z-10 flex h-full flex-col justify-between bg-[#F9FBFF] ${className}`}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Calibrated below-the-fold scroll reveal that keeps content legible (`opacity >= 0.92` at start)
 * and transitions smoothly over `transform` & `opacity`.
 */
export function ScrollReveal({
  children,
  delay = 0,
  className = "",
}: ScrollRevealProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.92, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.24, delay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
