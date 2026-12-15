import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Bell, CheckCheck, ChevronLeft, ChevronRight, X } from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentNotifications } from "@/hooks/useDocumentNotifications";
import { ROUTES } from "@/routes";
import type { DocumentNotification } from "@/services/notification.service";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const iconButton = "inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-subtle)] hover:bg-[var(--surface-mist)] disabled:opacity-40";

export function DocumentNotifications() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN" && user?.role !== "ADVISOR") return null;
  return <NotificationBell key={user.id} role={user.role} />;
}

function NotificationBell({ role }: { role: "ADMIN" | "ADVISOR" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { inbox, page, setPage, unread, loading, error, saving, markRead, refresh, connectionStatus } =
    useDocumentNotifications();

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    router.events.on("routeChangeStart", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      router.events.off("routeChangeStart", close);
    };
  }, [open, router.events]);

  const closePanel = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const selectNotification = async (item: DocumentNotification) => {
    if (!(await markRead(item))) return;
    closePanel();
    void router.push({
      pathname: ROUTES[role].DOCUMENTS,
      query: { tab: "requests", requestId: item.requestId },
    });
  };

  return (
    <div
      ref={root}
      className="relative ml-auto shrink-0"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") closePanel();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Thông báo tài liệu, ${unread} chưa đọc`}
        aria-expanded={open}
        title="Thông báo tài liệu"
        aria-controls={open ? "document-notifications" : undefined}
        className={`relative flex size-10 items-center justify-center rounded-full transition-colors hover:bg-[#E7EFFB] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${open ? "bg-[#E7EFFB] text-[var(--cobalt-start)]" : "text-[#3B4D66]"}`}
        onClick={() => {
          if (!open) {
            if (page === 0) refresh();
            else setPage(0);
          }
          setOpen(!open);
        }}
      >
        <Bell className="size-[21px]" />
        <span aria-live="polite" className="sr-only">{unread > 0 && `${unread} thông báo tài liệu chưa đọc`}</span>
        {unread > 0 && (
          <span className="absolute -right-0.5 top-0 min-w-4 rounded-full bg-[var(--cobalt-start)] px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <section
          id="document-notifications"
          aria-label="Thông báo tài liệu"
          className="absolute right-0 top-full z-50 mt-2 flex max-h-[min(32rem,calc(100dvh-5rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white text-[var(--ink-950)] [box-shadow:var(--shadow-floating)]"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-card)] py-3 pl-4 pr-2">
            <h2 className="font-display text-[15px] font-semibold">Thông báo</h2>
            <button
              type="button"
              disabled={!unread || saving || !!error}
              onClick={() => void markRead()}
              className="ml-auto inline-flex items-center gap-1 py-1 text-xs font-semibold text-[var(--cobalt-start)] hover:underline disabled:text-[var(--ink-subtle)] disabled:no-underline"
            >
              <CheckCheck className="size-4" /> Đọc tất cả
            </button>
            <button type="button" className={iconButton} aria-label="Đóng thông báo" onClick={closePanel}>
              <X className="size-4" />
            </button>
          </div>
          {connectionStatus !== "connected" && connectionStatus !== "connecting" && (
            <p role="status" className="bg-amber-50 px-4 py-2 text-xs text-amber-900">
              Tạm ngừng cập nhật trực tiếp. <button type="button" className="underline" onClick={refresh}>Tải lại</button>
            </p>
          )}
          <div className="doc-thin-scrollbar min-h-0 overflow-y-auto" key={page}>
            {error ? (
              <p role="alert" className="p-5 text-center text-sm">
                {error} <button type="button" className="font-semibold text-[var(--cobalt-start)]" onClick={refresh}>Thử lại</button>
              </p>
            ) : loading ? (
              <p role="status" className="p-6 text-center text-sm">Đang tải thông báo…</p>
            ) : !inbox?.content.length ? (
              <p className="py-10 text-center text-sm text-[var(--ink-subtle)]">Bạn chưa có thông báo tài liệu.</p>
            ) : inbox.content.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={saving}
                onClick={() => void selectNotification(item)}
                className={`flex w-full items-start gap-2.5 border-b border-[var(--border-row)] px-4 py-3.5 text-left last:border-0 hover:bg-[#E7EFFB] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)] ${item.isRead ? "" : "bg-[#F4F8FF]"}`}
              >
                <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${item.isRead ? "" : "bg-[var(--cobalt-start)]"}`}>
                  {!item.isRead && <span className="sr-only">Chưa đọc</span>}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</span>
                  <span className="mt-1 block whitespace-pre-line text-[13px] leading-5 text-[#415673] [overflow-wrap:anywhere]">{item.content}</span>
                  <time className="mt-1.5 block text-xs text-[var(--ink-subtle)]" dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                </span>
              </button>
            ))}
          </div>
          {inbox && inbox.page.totalPages > 1 && (
            <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-card)] px-3 py-1.5 text-xs">
              <button type="button" className={iconButton} aria-label="Trang trước" disabled={loading || page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></button>
              Trang {page + 1} / {inbox.page.totalPages}
              <button type="button" className={iconButton} aria-label="Trang sau" disabled={loading || page + 1 >= inbox.page.totalPages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
