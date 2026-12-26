import { useId } from "react";
import Image from "next/image";

interface HcmuteEmblemProps {
  tone?: "light" | "dark";
  size?: "xs" | "sm" | "md";
  priority?: boolean;
  className?: string;
}

const EMBLEM_SIZE_CLASSES = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-9 w-9",
} as const;

export function HcmuteEmblem({
  tone = "light",
  size = "md",
  priority = false,
  className = "",
}: HcmuteEmblemProps) {
  const ringClass =
    tone === "dark"
      ? "ring-1 ring-white/25"
      : "ring-1 ring-[var(--border-card-flat,#DCE4F0)]";

  return (
    <span
      className={`relative shrink-0 overflow-hidden rounded-full bg-white ${EMBLEM_SIZE_CLASSES[size]} ${ringClass} ${className}`}
    >
      <Image
        src="/assets/images/hcmute-logo.png"
        alt="Biểu trưng Trường ĐH Công nghệ Kỹ thuật TP.HCM"
        width={52}
        height={52}
        priority={priority}
        className="absolute -top-[1px] left-1/2 h-[136%] w-[136%] max-w-none -translate-x-1/2 object-cover object-top"
      />
    </span>
  );
}

interface SiaLogoProps {
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  showBadge?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: "text-[18.5px]",
  md: "text-[20px]",
  lg: "text-[24px]",
} as const;

export function SiaLogo({
  tone = "light",
  size = "md",
  showBadge = true,
  className = "",
}: SiaLogoProps) {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, "");
  const arcGradId = `sia-arc-${safeId}`;
  const sparkGradId = `sia-spark-${safeId}`;
  const isDark = tone === "dark";

  return (
    <span
      className={`inline-flex items-center gap-1.5 select-none whitespace-nowrap ${className}`}
    >
      <span
        className={`relative inline-flex items-baseline font-display font-bold tracking-[0.03em] leading-none pr-[0.26em] ${SIZE_CLASSES[size]}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 92 28"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          className="pointer-events-none absolute -top-[0.48em] -left-[1%] h-[0.86em] w-[112%] overflow-visible"
        >
          <defs>
            <linearGradient id={arcGradId} x1="0%" y1="65%" x2="100%" y2="35%">
              {isDark ? (
                <>
                  <stop offset="0%" stopColor="#1D7AFC" stopOpacity="0" />
                  <stop offset="30%" stopColor="#2589FF" stopOpacity="0.88" />
                  <stop offset="76%" stopColor="#7CC4FF" stopOpacity="1" />
                  <stop offset="100%" stopColor="#1D7AFC" stopOpacity="0.22" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#0E4DA4" stopOpacity="0" />
                  <stop offset="30%" stopColor="#0E4DA4" stopOpacity="0.85" />
                  <stop offset="76%" stopColor="#2D7FF9" stopOpacity="1" />
                  <stop offset="100%" stopColor="#1862C6" stopOpacity="0.22" />
                </>
              )}
            </linearGradient>

            <radialGradient id={sparkGradId} cx="50%" cy="50%" r="50%">
              {isDark ? (
                <>
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="34%" stopColor="#7DD3FC" stopOpacity="0.9" />
                  <stop offset="68%" stopColor="#1D7AFC" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#1D7AFC" stopOpacity="0" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#2D7FF9" stopOpacity="0.6" />
                  <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#0E4DA4" stopOpacity="0" />
                </>
              )}
            </radialGradient>
          </defs>

          <path
            d="M 3 19.5 C 24 4, 58 -0.5, 76 9.5 C 83.5 13.5, 84 20.5, 79 25.5"
            stroke={`url(#${arcGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {isDark ? (
            <>
              <circle cx="76" cy="9.5" r="8.2" fill={`url(#${sparkGradId})`} />
              <circle cx="76" cy="9.5" r="2.7" fill="#FFFFFF" />
            </>
          ) : (
            <>
              <circle cx="76" cy="9.5" r="7.2" fill={`url(#${sparkGradId})`} />
              <circle cx="76" cy="9.5" r="3.5" fill="#1862C6" />
              <circle cx="76" cy="9.5" r="1.65" fill="#FFFFFF" />
            </>
          )}
        </svg>

        <span className={isDark ? "text-[#F8FBFF]" : "text-[#0B1A33]"}>SI</span>
        <span className={isDark ? "text-[#3B9BFF]" : "text-[#0E4DA4]"}>A</span>
      </span>

      {showBadge && (
        <span
          className={
            isDark
              ? "inline-flex items-center rounded-[5px] border border-[#7DBEFF]/35 bg-[#2690FF]/16 px-1.5 py-[3px] font-display text-[9.5px] font-bold leading-none tracking-[0.04em] text-[#93C5FD] -translate-y-[0.5px]"
              : "inline-flex items-center rounded-[5px] border border-[#C7DCF9] bg-[#EBF3FF] px-1.5 py-[3px] font-display text-[9.5px] font-bold leading-none tracking-[0.04em] text-[#0E4DA4] -translate-y-[0.5px]"
          }
        >
          HCMUTE
        </span>
      )}
    </span>
  );
}
