import { useId } from "react";

interface UteChatbotLogoProps {
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "text-[17px]",
  md: "text-[20px]",
  lg: "text-[24px]",
} as const;

export function UteChatbotLogo({
  tone = "light",
  size = "md",
  className = "",
}: UteChatbotLogoProps) {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, "");
  const arcGradId = `ute-arc-${safeId}`;
  const sparkGradId = `ute-spark-${safeId}`;
  const isDark = tone === "dark";

  return (
    <span
      className={`relative inline-flex items-baseline font-display font-bold tracking-[-0.025em] leading-none whitespace-nowrap select-none pr-[0.14em] ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 180 42"
        fill="none"
        className="pointer-events-none absolute -top-[0.44em] left-[16%] h-[0.94em] w-[86%] overflow-visible"
      >
        <defs>
          <linearGradient id={arcGradId} x1="0%" y1="60%" x2="100%" y2="40%">
            {isDark ? (
              <>
                <stop offset="0%" stopColor="#1D7AFC" stopOpacity="0" />
                <stop offset="35%" stopColor="#2589FF" stopOpacity="0.85" />
                <stop offset="78%" stopColor="#60B4FF" stopOpacity="1" />
                <stop offset="100%" stopColor="#1D7AFC" stopOpacity="0.25" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#0E4DA4" stopOpacity="0" />
                <stop offset="35%" stopColor="#0E4DA4" stopOpacity="0.82" />
                <stop offset="78%" stopColor="#2D7FF9" stopOpacity="1" />
                <stop offset="100%" stopColor="#1862C6" stopOpacity="0.22" />
              </>
            )}
          </linearGradient>

          <radialGradient id={sparkGradId} cx="50%" cy="50%" r="50%">
            {isDark ? (
              <>
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="32%" stopColor="#7DD3FC" stopOpacity="0.9" />
                <stop offset="68%" stopColor="#1D7AFC" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#1D7AFC" stopOpacity="0" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#2D7FF9" stopOpacity="0.55" />
                <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0E4DA4" stopOpacity="0" />
              </>
            )}
          </radialGradient>
        </defs>

        <path
          d="M 4 27 C 46 6, 128 -2, 160 14 C 169 18.5, 169 29, 159 38"
          stroke={`url(#${arcGradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {isDark ? (
          <>
            <circle cx="159" cy="14" r="11" fill={`url(#${sparkGradId})`} />
            <circle cx="159" cy="14" r="3.2" fill="#FFFFFF" />
          </>
        ) : (
          <>
            <circle cx="159" cy="14" r="8.5" fill={`url(#${sparkGradId})`} />
            <circle cx="159" cy="14" r="4.2" fill="#1862C6" />
            <circle cx="159" cy="14" r="2.1" fill="#FFFFFF" />
          </>
        )}
      </svg>

      <span className={isDark ? "text-[#F8FBFF]" : "text-[#0B1A33]"}>UTE</span>
      <span className={isDark ? "text-[#2690FF]" : "text-[#0E4DA4]"}>ChatBot</span>
    </span>
  );
}
