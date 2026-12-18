import { useRef, useState } from "react";
import { useRouter } from "next/router";
import { Loader2, MessageSquare, Plus, Search, Trash2 } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChatbot } from "@/contexts/ChatbotContext";
import { ROUTES } from "@/routes";

interface ChatbotConversationListProps {
  isCollapsed?: boolean;
  isChatbotRoute?: boolean;
  onSelect?: () => void;
}

export function ChatbotConversationList({
  isCollapsed = false,
  isChatbotRoute = true,
  onSelect,
}: ChatbotConversationListProps) {
  const router = useRouter();
  const {
    conversations,
    activeConversation,
    searchTerm,
    setSearchTerm,
    canUseChatbot,
    isSending,
    isLoadingConversations,
    conversationsError,
    refreshConversations,
    createConversation,
    selectConversation,
    deleteConversation,
  } = useChatbot();

  const dialog = useRef<HTMLDialogElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredConversations = conversations.filter((item) =>
    item.title.toLowerCase().includes(searchTerm.trim().toLowerCase())
  );

  const closeOnMobile = () => {
    if (window.innerWidth < 768) onSelect?.();
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteConversation(deleteTarget.id);
      dialog.current?.close();
      closeOnMobile();
    } catch {
      setDeleteError("Không thể xóa hội thoại. Vui lòng thử lại.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`space-y-2 border-b border-[var(--border-card)] ${isCollapsed ? "p-2" : "p-3.5"}`}>
        <Button
          type="button"
          disabled={!canUseChatbot || isSending}
          onClick={() => {
            createConversation();
            if (!isChatbotRoute) {
              void router.push(ROUTES.PUBLIC.CHATBOT);
            }
            closeOnMobile();
          }}
          title="Hội thoại mới"
          aria-label="Hội thoại mới"
          className={
            isCollapsed
              ? "h-10 w-full justify-center rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white px-0 text-[var(--cobalt-start)] shadow-none hover:border-[var(--cobalt-start)]/60 hover:bg-[#E7EFFB] active:bg-[#D9E7FB] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              : "h-11 md:h-10 w-full justify-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white px-3 text-[14px] font-medium text-[var(--ink-950)] shadow-none hover:border-[var(--cobalt-start)]/60 hover:bg-[#E7EFFB] hover:text-[var(--cobalt-start)] active:bg-[#D9E7FB] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          }
        >
          <Plus className="h-4 w-4 shrink-0 text-[var(--cobalt-start)]" aria-hidden="true" />
          {!isCollapsed && <span>Hội thoại mới</span>}
        </Button>
        {!isCollapsed && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]"
              aria-hidden="true"
            />
            <Input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Tìm hội thoại AI..."
              aria-label="Tìm hội thoại AI"
              className="h-9 rounded-[var(--radius-sm)] border-[var(--border-card-flat)] bg-white pl-[38px] pr-3 text-[13px] text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] shadow-none focus-visible:border-[var(--cobalt-start)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]/40"
            />
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {!isCollapsed && <h2 className="px-2 py-2 text-[12px] font-semibold text-[var(--ink-subtle)]">Hội thoại gần đây</h2>}

        {!isCollapsed && isLoadingConversations && conversations.length === 0 ? (
          <div className="flex items-center gap-2 px-2 py-4 text-xs text-[var(--ink-subtle)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--cobalt-start)]" />
            <span>Đang tải hội thoại...</span>
          </div>
        ) : !isCollapsed && conversationsError ? (
          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--status-error-fg)]/30 bg-[var(--status-error-bg)] p-2.5 text-xs text-[var(--status-error-fg)]">
            <p>{conversationsError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshConversations()}
              className="h-7 rounded-[var(--radius-sm)] border-[var(--status-error-fg)]/30 bg-white text-xs text-[var(--status-error-fg)] shadow-none hover:bg-white/80"
            >
              Thử lại
            </Button>
          </div>
        ) : (
          <>
            {filteredConversations.map((item) => {
              const isActive = activeConversation?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`group mb-1 flex items-center gap-1 rounded-[var(--radius-md)] transition-colors duration-150 ${
                    isActive
                      ? isChatbotRoute
                        ? "relative bg-[#D9E7FB] text-[var(--cobalt-hover)] font-medium ring-1 ring-[#BFD6F6]"
                        : "bg-[#E7EFFB]/70 text-[#3B4D66] font-medium"
                      : "text-[#3B4D66] hover:bg-[#E7EFFB]/65 hover:text-[var(--ink-950)]"
                  }`}
                >
                  <button
                    type="button"
                    title={item.title}
                    aria-label={item.title}
                    aria-current={isActive && isChatbotRoute ? "true" : undefined}
                    onClick={() => {
                      void selectConversation(item.id);
                      if (!isChatbotRoute) {
                        void router.push(ROUTES.PUBLIC.CHATBOT);
                      }
                      closeOnMobile();
                    }}
                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-md)] p-2 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                      isCollapsed ? "justify-center" : ""
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.title}</span>}
                  </button>
                  {!isCollapsed && (
                    <button
                      type="button"
                      disabled={isSending || isDeleting}
                      aria-label={`Xóa hội thoại ${item.title}`}
                      title="Xóa hội thoại"
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeleteTarget({ id: item.id, title: item.title });
                        setDeleteError(null);
                        dialog.current?.showModal();
                      }}
                      className={`mr-1 rounded-[var(--radius-xs)] p-1 text-[var(--ink-subtle)] transition-opacity hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                        isActive ? "opacity-100" : "md:opacity-0 group-hover:opacity-100 focus:opacity-100"
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {!isCollapsed && filteredConversations.length === 0 && (
              <p className="px-2 py-4 text-xs text-[var(--ink-subtle)]">
                {searchTerm ? "Không tìm thấy hội thoại phù hợp." : "Chưa có hội thoại AI."}
              </p>
            )}
          </>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-label="Xóa hội thoại AI"
        onClose={() => setDeleteTarget(null)}
        onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
        onCancel={(event) => { if (isDeleting) event.preventDefault(); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[var(--border-card-flat)] bg-white p-5 text-left shadow-xl backdrop:bg-[var(--modal-overlay)]"
      >
        <h2 className="text-base font-semibold text-[var(--ink-950)]">Xóa hội thoại AI?</h2>
        <p className="mt-1 truncate text-sm font-medium text-[var(--cobalt-start)]">{deleteTarget?.title}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-subtle)]">
          Toàn bộ nội dung hội thoại sẽ bị xóa và không thể khôi phục.
        </p>
        {deleteError && <p role="alert" className="mt-3 text-sm text-red-700">{deleteError}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={isDeleting} onClick={() => dialog.current?.close()}>
            Hủy
          </Button>
          <Button type="button" disabled={isDeleting} onClick={handleDelete} className="bg-red-600 text-white hover:bg-red-700">
            {isDeleting ? "Đang xóa…" : deleteError ? "Thử lại" : "Xóa hội thoại"}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
