import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, useReducedMotion } from "framer-motion";
import { BotAvatar } from "@/components/shared/BotAvatar";
import { ROUTES } from "@/routes";
import type { NavItem } from "./navigation.config";

interface AppNavigationProps {
  items: NavItem[];
  isCollapsed?: boolean;
  isConsultationDockOpen?: boolean;
  onConsultationClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  onChatbotClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  onItemClick?: () => void;
  variant?: "default" | "documents";
}

export function AppNavigation({
  items,
  isCollapsed = false,
  isConsultationDockOpen = false,
  onConsultationClick,
  onChatbotClick,
  onItemClick,
  variant = "default",
}: AppNavigationProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const isDocuments = variant === "documents";

  return (
    <nav
      aria-label="Điều hướng chính"
      className={`relative flex shrink-0 flex-col ${
        isDocuments ? "gap-0.5 px-2.5 py-2.5" : "gap-1 p-2"
      }`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isDirectChatItem = item.href === ROUTES.PORTAL.CHAT;
        const isChatbotItem = item.href === ROUTES.PUBLIC.CHATBOT;

        const isRouteMatch =
          router.pathname === item.href || router.pathname.startsWith(`${item.href}/`);

        const isActive = isDirectChatItem
          ? isRouteMatch || isConsultationDockOpen
          : isChatbotItem && isConsultationDockOpen
            ? false
            : isRouteMatch;

        const navLabel = item.badge
          ? `${item.title} (${item.badge} chưa đọc)`
          : item.title;

        return (
          <Link
            key={item.href}
            href={item.href === ROUTES.ADMIN.DOCUMENTS
              ? { pathname: item.href, query: { tab: "auto" } }
              : item.href}
            onClick={(event) => {
              if (isDirectChatItem && onConsultationClick) {
                onConsultationClick(event);
              } else if (isChatbotItem && onChatbotClick) {
                onChatbotClick(event);
              }
              onItemClick?.();
            }}
            aria-label={navLabel}
            aria-current={isActive ? "page" : undefined}
            aria-expanded={
              isDirectChatItem && onConsultationClick
                ? isConsultationDockOpen
                : undefined
            }
            title={isCollapsed ? navLabel : undefined}
            className={`relative z-10 flex items-center transition-[background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              isDocuments
                ? `gap-2.5 rounded-[6px] px-2.5 py-2 text-[13.5px] ${
                    isActive
                      ? "bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                      : "font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  }`
                : `gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? "text-[var(--cobalt-start)] font-semibold"
                      : isChatbotItem && isConsultationDockOpen
                        ? "text-[#3B4D66] hover:bg-[#E7EFFB]/70 hover:text-[var(--ink-950)]"
                        : "text-[#3B4D66] hover:bg-[#E7EFFB]/70 hover:text-[var(--ink-950)]"
                  }`
            } ${isCollapsed ? "justify-center px-2" : ""}`}
          >
            {isActive && !isDocuments && (
              <motion.span
                layoutId="app-nav-active-card"
                aria-hidden="true"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 460, damping: 36 }
                }
                className="pointer-events-none absolute inset-0 -z-10 rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white"
              />
            )}
            <span className="relative inline-flex shrink-0">
              {isChatbotItem ? (
                <BotAvatar size={20} decorative />
              ) : (
                <Icon
                  className={`shrink-0 ${isDocuments ? "h-[17px] w-[17px]" : "h-5 w-5"} ${
                    isActive
                      ? isDirectChatItem
                        ? "text-[var(--advisor-teal-text)]"
                        : isDocuments
                          ? "text-[#0E4DA4]"
                          : "text-[var(--cobalt-start)]"
                      : isDocuments
                        ? "text-[#64748B]"
                        : ""
                  }`}
                />
              )}
              {isCollapsed && item.badge && (
                <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-[var(--radius-xs)] bg-[var(--cobalt-start)] px-1 text-[10px] font-bold text-white ring-2 ring-[var(--sidebar-bg)] tabular-nums">
                  {item.badge}
                </span>
              )}
            </span>

            {!isCollapsed && (
              <span className="flex-1 truncate">{item.title}</span>
            )}

            {!isCollapsed && item.badge && (
              <span className="rounded-[var(--radius-xs)] bg-[var(--cobalt-start)] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
