import { useEffect } from "react";
import { useRouter } from "next/router";
import { Maximize2, RefreshCw, UserPlus, WifiOff, X } from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useConsultation } from "@/contexts/ConsultationContext";
import { useAvatar } from "@/hooks/useAvatar";
import { useChat } from "@/hooks/useChat";
import { ROUTES } from "@/routes";
import { authStorage } from "@/utils/auth-storage";
import { AdvisorConversationList } from "./AdvisorConversationList";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";

interface ConsultationDockProps {
  isWideDesktop: boolean;
}

/**
 * Right slide-over Consultation Dock on `/chatbot` for students on desktop (>= 1024px).
 * Stays mounted once opened so scroll position, history, and failed/sending messages persist
 * across open/close cycles, while gating `isTabVisible` strictly on open + thread visibility.
 */
export function ConsultationDock({ isWideDesktop }: ConsultationDockProps) {
  const router = useRouter();
  const { user } = useAuth();
  const effectiveAccountId = String(user?.id || authStorage.getAccountId() || "");

  const {
    conversations,
    avatarRevision,
    selectedContact,
    isConversationsLoading,
    conversationsError,
    connectionStatus: sharedConnectionStatus,
    socketError,
    isTabVisible,
    isAdvisorDialogOpen,
    isDockOpen,
    hasOpenedDockOnce,
    dockView,
    setDockView,
    draftByPartner,
    setDraftForPartner,
    closeConsultationDock,
    refreshConversations,
    handleSelectConversation,
    setIsAdvisorDialogOpen,
    sendSocketMessage,
    reconnectSocket,
    subscribeSocketEvents,
    markLocalConversationRead,
  } = useConsultation();

  const selectedConversation = selectedContact
    ? conversations.find((c) => c.partnerId === selectedContact.accountId)
    : undefined;

  const partnerAvatar = useAvatar(selectedContact?.accountId, avatarRevision);
  const effectiveSelectedContact = selectedContact
    ? {
        ...selectedContact,
        avatarUrl: partnerAvatar?.url,
        fullName: selectedConversation?.partnerName || selectedContact.fullName,
        departmentName:
          selectedContact.departmentName ?? selectedConversation?.partnerDepartment ?? null,
      }
    : null;

  const showingThread = Boolean(effectiveSelectedContact && dockView === "thread");

  const {
    messages,
    sendMessage,
    retryMessage,
    deleteFailedMessage,
    hideMessageForMe,
    recallMessage,
    connectionStatus,
    reconnect,
    error: chatError,
    partnerLastReadAt,
    isHistoryLoading,
    historyError,
    hasOlder,
    loadOlder,
    retryHistory,
  } = useChat({
    currentUserId: effectiveAccountId,
    contactId: hasOpenedDockOnce ? effectiveSelectedContact?.accountId ?? null : null,
    initialPartnerLastReadAt: selectedConversation?.partnerLastReadAt ?? null,
    hasUnread: (selectedConversation?.unreadCount ?? 0) > 0,
    isTabVisible: Boolean(isTabVisible && isDockOpen && showingThread),
    connectionStatus: sharedConnectionStatus,
    socketError,
    sendSocketMessage,
    reconnectSocket,
    subscribeSocketEvents,
    onMarkedRead: markLocalConversationRead,
    onConversationsChanged: () => {
      refreshConversations({ silent: true });
    },
  });

  useEffect(() => {
    if (!isDockOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isAdvisorDialogOpen) {
        closeConsultationDock();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeConsultationDock, isAdvisorDialogOpen, isDockOpen]);

  if (!hasOpenedDockOnce) {
    return null;
  }

  const showReconnectBanner =
    connectionStatus === "reconnecting" || connectionStatus === "disconnected";
  const partnerId = effectiveSelectedContact?.accountId ?? "";
  const draftValue = partnerId ? draftByPartner[partnerId] ?? "" : "";

  const handleSendMessage = (text: string): boolean => {
    if (!effectiveSelectedContact) return false;
    return sendMessage(text, effectiveSelectedContact.accountId);
  };

  const handleExpandToFullPage = () => {
    closeConsultationDock();
    void router.push(ROUTES.PORTAL.CHAT);
  };

  return (
    <aside
      aria-label="Tư vấn trực tiếp"
      aria-hidden={!isDockOpen}
      inert={!isDockOpen}
      className={`${
        isDockOpen ? "flex" : "hidden"
      } h-full w-[380px] max-w-full flex-col border-l border-[#C5D2E6] bg-[#F8FAFD] ${
        isWideDesktop
          ? "relative shrink-0"
          : "absolute inset-y-0 right-0 z-30 shadow-[-12px_0_32px_rgba(11,26,51,0.12)]"
      }`}
    >
      {/* Distinct Dock Header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-card)] bg-white/90 backdrop-blur-md px-4">
        <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#0B1A33]">
          Tư vấn trực tiếp
        </h2>

        <div className="flex items-center gap-1">
          {!showingThread && (
            <button
              type="button"
              onClick={() => setIsAdvisorDialogOpen(true)}
              aria-label="Liên hệ tư vấn viên"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[#E7EFFB] px-2.5 text-[12px] font-semibold text-[var(--cobalt-start)] hover:bg-[var(--cobalt-start)] hover:text-white transition-colors duration-[120ms] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Liên hệ</span>
            </button>
          )}
          {showingThread && (
            <button
              type="button"
              onClick={() => setDockView("list")}
              className="rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--cobalt-start)] hover:bg-[#E7EFFB] transition-colors duration-[120ms] cursor-pointer"
            >
              Danh sách
            </button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleExpandToFullPage}
            title="Mở toàn màn hình"
            aria-label="Mở tư vấn toàn màn hình"
            className="h-8 w-8 text-[#4E617D] hover:bg-[#EEF3FA] hover:text-[#0B1A33]"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closeConsultationDock}
            title="Đóng"
            aria-label="Đóng khung tư vấn"
            className="h-8 w-8 text-[#4E617D] hover:bg-[#EEF3FA] hover:text-[#0B1A33]"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Dock Body: Advisor List or Conversation Thread */}
      {!showingThread || !effectiveSelectedContact ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <AdvisorConversationList
            role="STUDENT"
            conversations={conversations}
            selectedPartnerId={effectiveSelectedContact?.accountId ?? null}
            onSelectConversation={(item) => {
              handleSelectConversation(item);
              setDockView("thread");
            }}
            onOpenAdvisorDialog={() => setIsAdvisorDialogOpen(true)}
            isLoading={isConversationsLoading}
            error={conversationsError}
            onRetry={refreshConversations}
            layoutIdPrefix="dock-inbox"
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col chat-stage-bg">
          {/* Active Advisor Sub-header */}
          <div className="flex items-center gap-2.5 border-b border-[#D3DFF0] bg-white px-4 py-2.5 shrink-0">
            <UserAvatar
              name={effectiveSelectedContact.fullName}
              seed={effectiveSelectedContact.accountId}
              role="ADVISOR"
              avatarUrl={effectiveSelectedContact.avatarUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="font-display truncate text-[13px] font-semibold text-[#0B1A33]">
                  {effectiveSelectedContact.fullName}
                </p>
                <span className="shrink-0 rounded-[var(--radius-xs)] border border-[var(--advisor-teal-ring)]/35 bg-[var(--advisor-teal-bg)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--advisor-teal-text)]">
                  Tư vấn viên
                </span>
              </div>
              <p className="truncate text-[12px] text-[#4E617D]">
                {effectiveSelectedContact.departmentName || "Tư vấn trực tiếp"}
              </p>
            </div>
          </div>

          {showReconnectBanner && (
            <div className="flex items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-[12px] font-medium text-[#92400E]">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                <span className="truncate">
                  {connectionStatus === "reconnecting"
                    ? "Đang tự động kết nối lại..."
                    : "Mất kết nối máy chủ."}
                </span>
              </span>
              <button
                type="button"
                onClick={reconnect}
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#B45309] underline underline-offset-2 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {chatError && (
            <div className="border-b border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-[12px] font-medium text-[#B91C1C]">
              {chatError}
            </div>
          )}

          <MessageList
            compact
            messages={messages}
            currentUserId={effectiveAccountId}
            userRole="STUDENT"
            selectedContact={effectiveSelectedContact}
            partnerLastReadAt={partnerLastReadAt}
            hasOlder={hasOlder}
            isHistoryLoading={isHistoryLoading}
            historyError={historyError}
            onRetryHistory={() => void retryHistory()}
            onLoadOlder={() => void loadOlder()}
            onRetryMessage={retryMessage}
            onDeleteFailedMessage={deleteFailedMessage}
            onHideMessage={hideMessageForMe}
            onRecallMessage={recallMessage}
          />

          <ChatInput
            compact
            autoFocus={isDockOpen}
            value={draftValue}
            onChange={(next) => setDraftForPartner(partnerId, next)}
            onSend={handleSendMessage}
            disabled={!effectiveSelectedContact}
            placeholder={`Nhắn tin cho ${effectiveSelectedContact.fullName}...`}
          />
        </div>
      )}
    </aside>
  );
}
