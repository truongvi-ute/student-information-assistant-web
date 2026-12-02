import { useSyncExternalStore } from "react";

function subscribeDockCapable(callback: () => void) {
  const media = window.matchMedia("(min-width: 1024px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getDockCapableSnapshot() {
  return window.matchMedia("(min-width: 1024px)").matches;
}

function subscribeWideDesktop(callback: () => void) {
  const media = window.matchMedia("(min-width: 1440px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getWideDesktopSnapshot() {
  return window.matchMedia("(min-width: 1440px)").matches;
}

export interface ViewportTier {
  /** >= 1024px: desktop screens supporting the right slide-over Consultation Dock */
  isDockCapable: boolean;
  /** >= 1440px: wide desktop screens supporting a full 3-column push layout */
  isWideDesktop: boolean;
}

/**
 * Hydration-safe viewport tier detector splitting desktop push, overlay, and mobile fallback modes.
 */
export function useViewportTier(): ViewportTier {
  const isDockCapable = useSyncExternalStore(
    subscribeDockCapable,
    getDockCapableSnapshot,
    () => false,
  );
  const isWideDesktop = useSyncExternalStore(
    subscribeWideDesktop,
    getWideDesktopSnapshot,
    () => false,
  );

  return { isDockCapable, isWideDesktop };
}
