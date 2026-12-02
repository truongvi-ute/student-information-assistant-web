import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect, useMemo, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { PanelLeftClose, PanelLeft, LogOut, MoreHorizontal, LockKeyhole } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { ROUTES } from "@/routes";
import type { UserProfile } from "@/types/auth";
import { UteChatbotLogo } from "@/components/brand/UteChatbotLogo";
import { AppNavigation } from "./AppNavigation";
import { getNavItemsByRole } from "./navigation.config";

interface AppSidebarProps {
  children?: ReactNode;
  currentUser: UserProfile | null;
  chatUnreadCount?: number;
  isConsultationDockOpen?: boolean;
  onConsultationClick?: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
  onChatbotClick?: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
  onLogout: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: () => void;
}

export function AppSidebar({
  children,
  currentUser,
  chatUnreadCount = 0,
  isConsultationDockOpen = false,
  onConsultationClick,
  onChatbotClick,
  onLogout,
  isCollapsed,
  onToggleCollapse,
  onNavigate,
}: AppSidebarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const role = currentUser?.role?.toUpperCase();
  const navItems = useMemo(() => {
    const baseItems = getNavItemsByRole(role);
    if (!chatUnreadCount || chatUnreadCount <= 0) {
      return baseItems;
    }
    const badgeText = chatUnreadCount > 99 ? "99+" : String(chatUnreadCount);
    return baseItems.map((item) =>
      item.href === ROUTES.PORTAL.CHAT
        ? { ...item, badge: badgeText }
        : item,
    );
  }, [chatUnreadCount, role]);
  const displayName = currentUser?.fullName || currentUser?.email || "Tài khoản";
  const displayRole = role === "ADMIN" ? "Quản trị viên" : role === "ADVISOR" ? "Tư vấn viên" : "Sinh viên";

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <aside aria-label="Thanh điều hướng" className="flex h-full w-full min-h-0 flex-col border-r border-[var(--border-card-flat)] bg-[var(--sidebar-bg)] text-[var(--ink-950)]">
      <div className={`flex h-16 shrink-0 items-center border-b border-[var(--border-card)] bg-white/75 ${isCollapsed ? "justify-center px-2" : "justify-between gap-1.5 px-2.5"}`}>
        {!isCollapsed ? (
          <>
            <Link
              href={ROUTES.PUBLIC.HOME}
              onClick={onNavigate}
              aria-label="UTEChatBot - Phòng Đào tạo HCMUTE"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-sm)] py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-[var(--border-card-flat)]">
                <Image
                  src="/assets/images/hcmute-logo.png"
                  alt="Logo HCMUTE"
                  width={52}
                  height={52}
                  className="absolute -top-[1px] left-1/2 h-[136%] w-[136%] max-w-none -translate-x-1/2 object-cover object-top"
                />
              </span>
              <span className="flex min-w-0 flex-col pt-1.5">
                <UteChatbotLogo tone="light" size="sm" />
                <span className="mt-0.5 truncate text-[10.5px] font-normal leading-tight text-[var(--ink-subtle)]">
                  Phòng Đào tạo · HCMUTE
                </span>
              </span>
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              title="Thu gọn thanh điều hướng"
              aria-label="Thu gọn thanh điều hướng"
              className="h-7 w-7 shrink-0 rounded-[var(--radius-sm)] text-[var(--ink-subtle)] hover:bg-[#E7EFFB] hover:text-[var(--ink-950)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="HCMUTE · Mở rộng thanh điều hướng"
            aria-label="Mở rộng thanh điều hướng"
            className="group relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[var(--border-card-flat)] transition-shadow duration-150 hover:ring-2 hover:ring-[var(--cobalt-start)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            <Image
              src="/assets/images/hcmute-logo.png"
              alt="Logo HCMUTE"
              width={50}
              height={50}
              className="absolute -top-[1px] left-1/2 h-[136%] w-[136%] max-w-none -translate-x-1/2 object-cover object-top"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center bg-[#08152B]/78 text-[#F8FBFF] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <PanelLeft className="h-4 w-4" />
            </span>
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <AppNavigation
          items={navItems}
          isCollapsed={isCollapsed}
          isConsultationDockOpen={isConsultationDockOpen}
          onConsultationClick={onConsultationClick}
          onChatbotClick={onChatbotClick}
          onItemClick={onNavigate}
        />
        {children}
      </div>

      {currentUser ? (
        <div ref={menuRef} className="relative shrink-0 border-t border-[var(--border-card)] bg-white/65 p-2">
          {profileMenuOpen && (
            <div className={`absolute bottom-full mb-2 rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white py-1.5 text-[var(--ink-950)] [box-shadow:var(--shadow-floating)] z-40 ${isCollapsed ? "left-2 w-56" : "left-2 right-2"}`}>
              <div className="border-b border-[#DCE4F0] px-3.5 py-2">
                <p className="truncate text-xs font-semibold">{displayName}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-[#4E617D]">{currentUser.email}</p>
                <p className="mt-1 text-[11.5px] text-[#4E617D]">{displayRole}</p>
              </div>
              <Link
                href={ROUTES.AUTH.CHANGE_PASSWORD}
                onClick={() => {
                  setProfileMenuOpen(false);
                  onNavigate();
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <LockKeyhole className="h-4 w-4 text-[#475569]" />
                Đổi mật khẩu
              </Link>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Đăng xuất
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setProfileMenuOpen(!profileMenuOpen)}
            aria-label="Menu tài khoản"
            aria-expanded={profileMenuOpen}
            title={isCollapsed ? displayName : undefined}
            className={`flex w-full items-center rounded-[var(--radius-md)] p-2 text-left hover:bg-[#E7EFFB]/70 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${isCollapsed ? "justify-center" : "gap-2.5"}`}
          >
            <UserAvatar
              name={displayName}
              seed={currentUser.id ? String(currentUser.id) : displayName}
              role={role === "ADVISOR" ? "ADVISOR" : role === "ADMIN" ? "ADMIN" : "STUDENT"}
              size="sm"
              showAdvisorRing={role === "ADVISOR"}
            />
            {!isCollapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[var(--ink-950)]">{displayName}</p>
                  <p className="text-[11.5px] text-[var(--ink-subtle)]">{displayRole}</p>
                </div>
                <MoreHorizontal className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
              </>
            )}
          </button>
        </div>
      ) : (
        <Link href={ROUTES.AUTH.LOGIN} onClick={onNavigate} title="Đăng nhập" className="m-2 shrink-0 rounded-[var(--radius-sm)] bg-[var(--cobalt-start)] hover:bg-[var(--cobalt-hover)] active:bg-[var(--cobalt-active)] px-2 py-2.5 text-center text-xs font-semibold text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
          {isCollapsed ? "Vào" : "Đăng nhập"}
        </Link>
      )}
    </aside>
  );
}
