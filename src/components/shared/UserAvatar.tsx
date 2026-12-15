import { useAvatar } from "@/hooks/useAvatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const ACADEMIC_AVATAR_TONES = [
  "bg-[var(--avatar-cobalt-bg)] text-[var(--avatar-cobalt-fg)]",
  "bg-[var(--avatar-teal-bg)] text-[var(--avatar-teal-fg)]",
  "bg-[var(--avatar-sky-bg)] text-[var(--avatar-sky-fg)]",
  "bg-[var(--avatar-indigo-bg)] text-[var(--avatar-indigo-fg)]",
] as const;

export function getAcademicAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ACADEMIC_AVATAR_TONES[Math.abs(hash) % ACADEMIC_AVATAR_TONES.length];
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-8 w-8 text-xs",
  md: "h-9 w-9 text-[14px]",
  lg: "h-10 w-10 text-[14px]",
  xl: "h-[52px] w-[52px] text-[18px]",
};

interface UserAvatarProps {
  name: string;
  accountId?: string;
  avatarRevision?: number;
  seed?: string;
  role?: "ADVISOR" | "STUDENT" | "ADMIN";
  avatarUrl?: string | null;
  size?: UserAvatarSize;
  tone?: "light" | "navy";
  isSelected?: boolean;
  isUnread?: boolean;
  showAdvisorRing?: boolean;
  ringGapSurface?: "white" | "mist";
  className?: string;
}

/**
 * Shared circular human avatar supporting deterministic 4-tone initials,
 * optional real avatar images, dark sidebar contrast, and advisor Teal double rings.
 */
export function UserAvatar({
  name,
  accountId,
  avatarRevision,
  seed,
  role,
  avatarUrl,
  size = "md",
  tone = "light",
  isSelected = false,
  isUnread = false,
  showAdvisorRing = true,
  ringGapSurface = "white",
  className,
}: UserAvatarProps) {
  const avatar = useAvatar(accountId, avatarRevision);
  const imageUrl = accountId ? avatar?.url : avatarUrl;
  const isNavy = tone === "navy";
  const useAdvisorRing = role === "ADVISOR" && !isNavy && showAdvisorRing;
  const fallbackTone = isNavy
    ? isSelected
      ? "bg-[#1862C6] text-white"
      : isUnread
        ? "bg-[#38BDF8]/25 text-[#F8FBFF]"
        : "bg-white/12 text-[#E7EFFB]"
    : isSelected
      ? "bg-[#0E4DA4] text-white"
      : getAcademicAvatarTone(seed || name);

  const ringClass = useAdvisorRing
    ? ringGapSurface === "mist"
      ? "shadow-[0_0_0_2px_#EDF3FB,0_0_0_4px_var(--advisor-teal-ring)]"
      : "shadow-[0_0_0_2px_#FFFFFF,0_0_0_4px_var(--advisor-teal-ring)]"
    : isNavy
      ? "border border-white/20"
      : "border border-[var(--border-card)]";

  return (
    <Avatar
      role="img"
      aria-label={name}
      className={cn(
        "shrink-0",
        SIZE_CLASSES[size],
        ringClass,
        className,
      )}
    >
      {imageUrl ? (
        <AvatarImage key={imageUrl} src={imageUrl} alt={name} className="object-cover" />
      ) : null}
      <AvatarFallback className={cn("font-bold", fallbackTone)}>
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
