import { Be_Vietnam_Pro, Fraunces, Source_Sans_3 } from "next/font/google";

/**
 * Be Vietnam Pro - Primary display & Hero font calibrated for Vietnamese diacritics.
 */
export const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: true,
  adjustFontFallback: true,
  fallback: ["system-ui", "sans-serif"],
  variable: "--font-display",
});

/**
 * Fraunces - Editorial serif italic accent for Hero emphasis phrase ("điều khoản gốc.").
 */
export const fraunces = Fraunces({
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["600"],
  style: ["italic"],
  display: "swap",
  preload: true,
  adjustFontFallback: true,
  fallback: ["Georgia", "serif"],
  variable: "--font-serif-accent",
});

/**
 * Source Sans 3 - Variable body font optimized by Next.js for crisp long-form reading.
 */
export const sourceSans3 = Source_Sans_3({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-source-sans-3",
});
