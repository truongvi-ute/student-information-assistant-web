import { useId } from "react";
import { cn } from "@/lib/utils";

interface BotAvatarProps {
  size?: number;
  onDark?: boolean;
  thinking?: boolean;
  decorative?: boolean;
  className?: string;
}

/**
 * Geometric square-rounded monogram avatar for SIA.
 * Uses unique SVG gradient IDs via `useId` so multiple inline instances never collide.
 */
export function BotAvatar({
  size = 36,
  onDark = false,
  thinking = false,
  decorative = false,
  className,
}: BotAvatarProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `sia-bot-g-${uid}`;
  const isCompact = size < 32;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "SIA"}
      aria-hidden={decorative ? "true" : undefined}
      className={cn("shrink-0 select-none", className)}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0E2347" />
          <stop offset="1" stopColor="#1862C6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="12" fill={`url(#${gradId})`} />
      {isCompact ? (
        <>
          <path
            d="M40.5 23 C40 18.2, 23.5 18.2, 23.5 24.8 C23.5 31.2, 40.5 31, 40.5 38.8 C40.5 45.6, 23.5 45.6, 23 40.2"
            fill="none"
            stroke="#fff"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="48"
            cy="16"
            r="5.5"
            fill="#F59E0B"
            stroke="#0E2347"
            strokeWidth="2"
          />
        </>
      ) : (
        <>
          <circle
            cx="32"
            cy="32"
            r="22"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.5"
            strokeWidth="2"
          />
          <path
            d="M39.5 24.2 C39 19.8, 24.8 19.8, 24.8 25.6 C24.8 31.2, 39.2 31, 39.2 37.8 C39.2 43.8, 24.8 43.8, 24.4 39.2"
            fill="none"
            stroke="#fff"
            strokeWidth="5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g className={thinking ? "bot-avatar-orbit" : undefined}>
            <circle
              cx="47.6"
              cy="16.4"
              r="4.5"
              fill="#F59E0B"
              stroke="#0E2347"
              strokeWidth="1.5"
            />
          </g>
        </>
      )}
      {onDark && (
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="11"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.25"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}
