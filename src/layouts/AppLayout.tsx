import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/router";

interface SidebarControls {
  isDesktop: boolean;
  isSidebarOpen: boolean;
  isCollapsed: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
  closeMobileSidebar: () => void;
}

interface AppLayoutProps {
  sidebar: (controls: SidebarControls) => ReactNode;
  children: ReactNode;
  variant?: "default" | "documents";
}

const AppLayoutContext = createContext<SidebarControls | undefined>(undefined);

function subscribeToScreen(callback: () => void) {
  const media = window.matchMedia("(min-width: 768px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  return window.matchMedia("(min-width: 768px)").matches;
}

export function AppLayout({ sidebar, children, variant = "default" }: AppLayoutProps) {
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const isDesktop = useSyncExternalStore(subscribeToScreen, getDesktopSnapshot, () => true);

  useEffect(() => {
    const closeMobile = () => setIsMobileOpen(false);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobile();
    };
    router.events.on("routeChangeStart", closeMobile);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      router.events.off("routeChangeStart", closeMobile);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [router.events]);

  const controls: SidebarControls = {
    isDesktop,
    isSidebarOpen: isDesktop ? !isCollapsed : isMobileOpen,
    isCollapsed: isDesktop && isCollapsed,
    openSidebar: () => isDesktop ? setIsCollapsed(false) : setIsMobileOpen(true),
    closeSidebar: () => isDesktop ? setIsCollapsed(true) : setIsMobileOpen(false),
    toggleSidebar: () => isDesktop ? setIsCollapsed((current) => !current) : setIsMobileOpen((current) => !current),
    closeMobileSidebar: () => setIsMobileOpen(false),
  };

  const isDocuments = variant === "documents";

  return (
    <AppLayoutContext.Provider value={controls}>
      <div
        className={`flex h-dvh w-full overflow-hidden text-[var(--ink-950)] ${
          isDocuments ? "bg-white" : "bg-[var(--surface-mist)]"
        }`}
      >
        <div
          inert={!isDesktop && !isMobileOpen}
          className={`fixed inset-y-0 left-0 z-40 h-full shrink-0 transition-[width,transform] duration-150 md:relative ${
            isDocuments ? "w-[260px]" : "w-[256px]"
          } ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          } ${
            isCollapsed
              ? "md:w-16"
              : isDocuments
                ? "md:w-[240px]"
                : "md:w-[256px]"
          }`}
        >
          {sidebar(controls)}
        </div>
        {isMobileOpen && (
          <button
            type="button"
            aria-label="Đóng thanh điều hướng"
            onClick={controls.closeMobileSidebar}
            className="fixed inset-0 z-30 bg-[#0B1A33]/35 backdrop-blur-xs md:hidden"
          />
        )}
        <div className="@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </div>
    </AppLayoutContext.Provider>
  );
}

export function useAppLayout() {
  const context = useContext(AppLayoutContext);
  if (!context) {
    throw new Error("useAppLayout phải được sử dụng bên trong AppLayout");
  }
  return context;
}
