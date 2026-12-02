import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Menu, X } from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { UteChatbotLogo } from "@/components/brand/UteChatbotLogo";
import { ROUTES } from "@/routes";

type MainLayoutProps = {
  children: ReactNode;
  activeSectionId?: string;
  headerTone?: "transparent" | "light" | "dark";
  onNavigateSection?: (sectionId: string) => void;
  lockedViewport?: boolean;
};

const NAV_LINKS = [
  { label: "Trang chủ", href: "#top" },
  { label: "Kiểm chứng", href: "#kiem-chung" },
  { label: "Quy trình", href: "#quy-trinh" },
  { label: "Liên hệ", href: "#lien-he" },
];

export function MainLayout({
  children,
  activeSectionId,
  headerTone,
  onNavigateSection,
  lockedViewport = false,
}: MainLayoutProps) {
  const { user, isAuthenticated } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (headerTone !== undefined) return;
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [headerTone]);

  const role = user?.role?.toUpperCase();
  const dashboardHref =
    role === "ADMIN"
      ? ROUTES.ADMIN.DASHBOARD
      : role === "ADVISOR"
        ? ROUTES.ADVISOR.DASHBOARD
        : ROUTES.PORTAL.CHAT;

  const consultationHref = isAuthenticated
    ? ROUTES.PORTAL.CHAT
    : `${ROUTES.AUTH.LOGIN}?redirect=${encodeURIComponent(ROUTES.PORTAL.CHAT)}`;

  const resolvedTone =
    mobileMenuOpen
      ? "light"
      : headerTone ?? (scrolled ? "light" : "transparent");
  const isDarkHeader = resolvedTone === "dark";

  const handleAnchorClick = (
    event: MouseEvent<HTMLAnchorElement>,
    sectionId: string
  ) => {
    setMobileMenuOpen(false);
    if (!onNavigateSection) return;
    event.preventDefault();
    onNavigateSection(sectionId);
  };

  return (
    <div
      id="top"
      className={`${
        lockedViewport ? "h-dvh overflow-hidden" : "min-h-screen"
      } flex flex-col bg-[#F6F8FC] text-[#0B1A33]`}
    >
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,color,backdrop-filter] duration-300 ${
          resolvedTone === "dark"
            ? "bg-[#0B1A33]/88 backdrop-blur-md border-b border-white/12"
            : resolvedTone === "light"
              ? "bg-[#F6F8FC]/92 backdrop-blur-md border-b border-[#DCE4F0]"
              : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href={ROUTES.PUBLIC.HOME}
            onClick={(e) => {
              if (onNavigateSection) {
                handleAnchorClick(e, "top");
              }
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              isDarkHeader ? "text-[#F8FBFF]" : "text-[#0B1A33]"
            }`}
            aria-label="UTEChatBot Trang chủ"
          >
            <Image
              src="/assets/images/hcmute-logo.png"
              alt="Biểu trưng Trường ĐH Công nghệ Kỹ thuật TP.HCM"
              width={32}
              height={32}
              className={`h-8 w-8 object-contain transition-[background-color,padding] duration-200 ${
                isDarkHeader ? "rounded bg-white p-0.5" : ""
              }`}
            />
            <UteChatbotLogo
              tone={isDarkHeader ? "dark" : "light"}
              size="sm"
              className="translate-y-[1.5px]"
            />
          </Link>

          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-5"
          >
            {NAV_LINKS.map((item) => {
              const sectionId = item.href.slice(1);
              const isActive = activeSectionId === sectionId;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, sectionId)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative px-2 py-1.5 whitespace-nowrap text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-md ${
                    isDarkHeader
                      ? isActive
                        ? "text-white"
                        : "text-[#C0CDE2] hover:bg-white/8 hover:text-white"
                      : isActive
                        ? "text-[#0B1A33]"
                        : "text-[#3B4D66] hover:bg-[#E7EFFB]/60 hover:text-[#0B1A33]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="main-nav-active-line"
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.24,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={`absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full ${
                        isDarkHeader ? "bg-white" : "bg-[#0E4DA4]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </a>
              );
            })}
            <Link
              href={consultationHref}
              className={`whitespace-nowrap px-2 py-1.5 rounded-md text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                isDarkHeader
                  ? "text-[#C0CDE2] hover:bg-white/8 hover:text-white"
                  : "text-[#3B4D66] hover:bg-[#E7EFFB]/60 hover:text-[#0B1A33]"
              }`}
            >
              Tư vấn trực tiếp
            </Link>
          </nav>

          <div className="hidden lg:flex shrink-0 items-center gap-3">
            {isAuthenticated ? (
              <Link
                href={dashboardHref}
                className={`whitespace-nowrap text-[14px] font-medium px-2.5 py-2 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                  isDarkHeader
                    ? "text-[#C0CDE2] hover:text-white"
                    : "text-[#3B4D66] hover:text-[#0B1A33]"
                }`}
              >
                {role === "STUDENT" ? "Hộp thư tư vấn" : "Trang quản lý"}
              </Link>
            ) : (
              <Link
                href={ROUTES.AUTH.LOGIN}
                className={`whitespace-nowrap text-[14px] font-medium px-2.5 py-2 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                  isDarkHeader
                    ? "text-[#C0CDE2] hover:text-white"
                    : "text-[#3B4D66] hover:text-[#0B1A33]"
                }`}
              >
                Đăng nhập
              </Link>
            )}
            <Link
              href={ROUTES.PUBLIC.CHATBOT}
              className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border-[1.5px] px-4 text-[14px] font-semibold transition-[background-color,border-color,color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 ${
                isDarkHeader
                  ? "border-white/75 bg-transparent text-white hover:bg-white/12 hover:border-white"
                  : "border-[var(--cobalt-start)] bg-white/88 text-[var(--cobalt-start)] hover:bg-[var(--surface-mist)] hover:border-[var(--cobalt-hover)] hover:text-[var(--cobalt-hover)]"
              }`}
            >
              <span>Mở Chatbot</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white/90 text-[#0B1A33] hover:bg-[#EEF3FA] transition-colors duration-150"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu điều hướng"}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DCE4F0] bg-white px-4 pb-5 pt-3 shadow-[0_14px_32px_rgba(11,26,51,0.08)]">
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href.slice(1))}
                  className="flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-[#0B1A33] hover:bg-[#EEF3FA]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href={consultationHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-[#0B1A33] hover:bg-[#EEF3FA]"
              >
                Tư vấn trực tiếp
              </Link>
            </nav>

            <div className="mt-3 flex flex-col gap-2 border-t border-[#DCE4F0] pt-3">
              <Link
                href={ROUTES.PUBLIC.CHATBOT}
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-11 items-center justify-center gap-2 rounded-lg border-[1.5px] border-[var(--cobalt-start)] bg-white px-4 text-[15px] font-semibold text-[var(--cobalt-start)] hover:bg-[var(--surface-mist)] hover:text-[var(--cobalt-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <span>Mở Chatbot</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={isAuthenticated ? dashboardHref : ROUTES.AUTH.LOGIN}
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-11 items-center justify-center rounded-lg border border-[#C5D2E6] bg-white px-4 text-[15px] font-medium text-[#0B1A33] hover:bg-[#EEF3FA]"
              >
                {isAuthenticated
                  ? role === "STUDENT"
                    ? "Hộp thư tư vấn"
                    : "Trang quản lý"
                  : "Đăng nhập"}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className={lockedViewport ? "relative flex-1 min-h-0 overflow-hidden" : "flex-1"}>
        {children}
      </main>
    </div>
  );
}
