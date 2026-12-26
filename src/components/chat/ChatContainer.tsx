import { DocumentNotifications } from "@/components/documents/DocumentNotifications";
import { useRouter } from "next/router";
import {
  ChevronLeft,
  PanelLeft,
  PanelRight,
  RefreshCw,
  UserPlus,
  WifiOff,
} from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useConsultation } from "@/contexts/ConsultationContext";
import { useAvatar } from "@/hooks/useAvatar";
import { useChat } from "@/hooks/useChat";
import { useViewportTier } from "@/hooks/useViewportTier";
import { useAppLayout } from "@/layouts/AppLayout";
import { ROUTES } from "@/routes";
import type { ChatProps } from "@/types/chat";
import { AdvisorConversationList } from "./AdvisorConversationList";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";

export function ChatContainer({
  accountId,
  currentUser: propCurrentUser,
}: ChatProps) {
  const router = useRouter();
  const { user: authUser } = useAuth();
  const currentUser = propCurrentUser || authUser;
  const effectiveAccountId = String(accountId || currentUser?.id || "");
  const { isDesktop, isSidebarOpen, openSidebar } = useAppLayout();
  const { isDockCapable } = useViewportTier();

  const {
    conversations,
    avatarRevision,
    selectedContact,
    setSelectedContact,
    isConversationsLoading,
    conversationsError,
    refreshConversations,
    handleSelectConversation,
    setIsAdvisorDialogOpen,
    openConsultationDock,
    draftByPartner,
    setDraftForPartner,
    connectionStatus: sharedConnectionStatus,
    socketError,
    isTabVisible,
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
    contactId: selectedContact?.accountId ?? null,
    initialPartnerLastReadAt: selectedConversation?.partnerLastReadAt ?? null,
    hasUnread: (selectedConversation?.unreadCount ?? 0) > 0,
    isTabVisible,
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

  const handleSendMessage = (text: string): boolean => {
    if (!effectiveSelectedContact) return false;
    return sendMessage(text, effectiveSelectedContact.accountId);
  };

  const normalizedRole = currentUser?.role?.toUpperCase();
  const userRole = normalizedRole === "ADVISOR" ? "ADVISOR" : "STUDENT";
  const isStudent = userRole === "STUDENT";
  const showDesktopStudentInbox = isStudent && isDockCapable;
  const showMobileStudentListOnly =
    isStudent && !isDockCapable && !effectiveSelectedContact;
  const showMobileAdvisorListOnly =
    !isStudent && !isDesktop && !effectiveSelectedContact;

  if (normalizedRole === "ADMIN") {
    return null;
  }

  const partnerId = effectiveSelectedContact?.accountId ?? "";
  const draftValue = partnerId ? draftByPartner[partnerId] ?? "" : "";

  const showReconnectBanner =
    connectionStatus === "reconnecting" || connectionStatus === "disconnected";

  const handleCollapseToDock = () => {
    openConsultationDock();
    void router.push(ROUTES.PUBLIC.CHATBOT);
  };

  if (showMobileStudentListOnly) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[#F8FAFD]">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#D3DFF0] bg-white/95 px-4">
          <div className="flex min-w-0 items-center gap-3">
            {!isSidebarOpen && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={openSidebar}
                aria-label="Mở danh sách"
                className="h-10 w-10 shrink-0 text-[#3B4D66] hover:bg-[#EEF3FA] hover:text-[#0B1A33] md:hidden"
              >
                <PanelLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="truncate font-display text-[15px] font-bold tracking-[-0.015em] text-[#0B1A33]">
                Hội thoại tư vấn
              </h1>
              {conversations.length > 0 && (
                <span className="shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-mist)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted-hero)] tabular-nums">
                  {conversations.length}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAdvisorDialogOpen(true)}
            aria-label="Tìm và liên hệ cố vấn mới"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[#E7EFFB] px-2.5 text-[12px] font-semibold text-[var(--cobalt-start)] hover:bg-[var(--cobalt-start)] hover:text-white transition-colors duration-[120ms] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Cố vấn</span>
          </button>
        </div>
        <AdvisorConversationList
          role="STUDENT"
          conversations={conversations}
          selectedPartnerId={null}
          onSelectConversation={handleSelectConversation}
          onOpenAdvisorDialog={() => setIsAdvisorDialogOpen(true)}
          isLoading={isConversationsLoading}
          error={conversationsError}
          onRetry={refreshConversations}
          layoutIdPrefix="chat-mobile-inbox"
        />
      </div>
    );
  }

  if (showMobileAdvisorListOnly) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[#F8FAFD]">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#D3DFF0] bg-white/95 px-4">
          <div className="flex min-w-0 items-center gap-3">
            {!isSidebarOpen && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={openSidebar}
                aria-label="Mở danh sách"
                className="h-10 w-10 shrink-0 text-[#3B4D66] hover:bg-[#EEF3FA] hover:text-[#0B1A33] md:hidden"
              >
                <PanelLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="truncate font-display text-[15px] font-bold tracking-[-0.015em] text-[#0B1A33]">
                Tin nhắn sinh viên
              </h1>
              {conversations.length > 0 && (
                <span className="shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-mist)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted-hero)] tabular-nums">
                  {conversations.length}
                </span>
              )}
            </div>
          </div>
          <DocumentNotifications />
        </div>
        <AdvisorConversationList
          role="ADVISOR"
          tone="light"
          conversations={conversations}
          selectedPartnerId={null}
          onSelectConversation={handleSelectConversation}
          isLoading={isConversationsLoading}
          error={conversationsError}
          onRetry={refreshConversations}
          layoutIdPrefix="chat-advisor-mobile-inbox"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-[#F8FAFD]">
      {/* Desktop (>= 1024px) Student Inbox Panel beside AI Sidebar */}
      {showDesktopStudentInbox && (
        <div className="flex w-[256px] xl:w-[272px] shrink-0 flex-col border-r border-[#D3DFF0] bg-[#F8FAFD]">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#D3DFF0] bg-white/90 backdrop-blur-md px-3.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="truncate font-display text-[15px] font-bold tracking-[-0.015em] text-[#0B1A33]">
                Hội thoại tư vấn
              </h2>
              {conversations.length > 0 && (
                <span className="shrink-0 rounded-[var(--radius-xs)] bg-[var(--surface-mist)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted-hero)] tabular-nums">
                  {conversations.length}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsAdvisorDialogOpen(true)}
              aria-label="Tìm và liên hệ cố vấn mới"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[#E7EFFB] px-2.5 text-[12px] font-semibold text-[var(--cobalt-start)] hover:bg-[var(--cobalt-start)] hover:text-white transition-colors duration-[120ms] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cố vấn</span>
            </button>
          </div>
          <AdvisorConversationList
            role="STUDENT"
            conversations={conversations}
            selectedPartnerId={effectiveSelectedContact?.accountId ?? null}
            onSelectConversation={handleSelectConversation}
            onOpenAdvisorDialog={() => setIsAdvisorDialogOpen(true)}
            isLoading={isConversationsLoading}
            error={conversationsError}
            onRetry={refreshConversations}
            layoutIdPrefix="chat-inbox"
          />
        </div>
      )}

      {/* Main Conversation Stage */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col chat-stage-bg">
        <div className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-card)] bg-white/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-3 min-w-0">
            {!isSidebarOpen && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={openSidebar}
                aria-label="Mở danh sách"
                className="h-10 w-10 shrink-0 text-[#3B4D66] hover:bg-[#EEF3FA] hover:text-[#0B1A33] md:hidden"
              >
                <PanelLeft className="w-5 h-5" />
              </Button>
            )}

            {effectiveSelectedContact ? (
              <div className="flex flex-1 items-center gap-2.5 sm:gap-3 min-w-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedContact(null)}
                  aria-label="Quay lại"
                  className={`h-9 w-9 shrink-0 text-[#3B4D66] hover:bg-[#EEF3FA] hover:text-[#0B1A33] ${
                    showDesktopStudentInbox ? "hidden" : "md:hidden"
                  }`}
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>

                <UserAvatar
                  name={effectiveSelectedContact.fullName}
                  seed={effectiveSelectedContact.accountId}
                  role={effectiveSelectedContact.role}
                  avatarUrl={effectiveSelectedContact.avatarUrl}
                  size="md"
                  className="h-8 w-8 text-[12px] sm:h-9 sm:w-9 sm:text-[14px]"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h1
                      title={effectiveSelectedContact.fullName}
                      className="font-display truncate text-[15px] font-bold tracking-[-0.015em] leading-snug text-[#0B1A33]"
                    >
                      {effectiveSelectedContact.fullName}
                    </h1>
                    <span
                      className={`text-[11.5px] px-1.5 py-0.5 rounded-[var(--radius-xs)] border font-semibold shrink-0 ${
                        effectiveSelectedContact.role === "ADVISOR"
                          ? "bg-[var(--advisor-teal-bg)] text-[var(--advisor-teal-text)] border-[var(--advisor-teal-ring)]/40"
                          : "bg-[var(--avatar-sky-bg)] text-[var(--avatar-sky-fg)] border-[#7DD3FC]/60"
                      }`}
                    >
                      {effectiveSelectedContact.role === "ADVISOR" ? "Cố vấn" : "Sinh viên"}
                    </span>
                  </div>
                  <p className="truncate text-[12.5px] leading-tight text-[#4E617D]">
                    {effectiveSelectedContact.departmentName || "Tư vấn trực tiếp"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <h1 className="font-display truncate text-[15px] font-bold tracking-[-0.015em] leading-snug text-[#0B1A33]">
                  {userRole === "STUDENT" ? "Tư vấn trực tiếp" : "Tin nhắn sinh viên"}
                </h1>
                <p className="truncate text-[12.5px] leading-tight text-[#4E617D]">
                  {userRole === "STUDENT"
                    ? "Trao đổi trực tiếp với cố vấn học tập"
                    : "Trao đổi và giải đáp cho sinh viên"}
                </p>
              </div>
            )}
          </div>

          <DocumentNotifications />
          {showDesktopStudentInbox && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCollapseToDock}
              className="h-9 shrink-0 gap-1.5 rounded-[var(--radius-sm)] border-[var(--border-card-flat)] px-3 text-[13px] font-medium text-[#0E4DA4] shadow-none hover:bg-[#E7EFFB] hover:border-[#BFD6F6]"
            >
              <PanelRight className="h-4 w-4" />
              <span>Thu về ngăn phải</span>
            </Button>
          )}
        </div>

        {showReconnectBanner && (
          <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs font-medium text-[#92400E] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
              <span>
                {connectionStatus === "reconnecting"
                  ? "Kết nối trò chuyện tạm gián đoạn. Đang tự động kết nối lại..."
                  : "Mất kết nối trò chuyện với máy chủ."}
              </span>
            </span>
            <button
              type="button"
              onClick={reconnect}
              className="inline-flex items-center gap-1 shrink-0 font-semibold text-[#B45309] hover:text-[#92400E] underline underline-offset-2 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Kết nối lại</span>
            </button>
          </div>
        )}

        {chatError && (
          <div className="border-b border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2 text-xs font-medium text-[#B91C1C]">
            {chatError}
          </div>
        )}

        <MessageList
          messages={messages}
          currentUserId={effectiveAccountId}
          userRole={userRole}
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
          value={draftValue}
          onChange={(next) => setDraftForPartner(partnerId, next)}
          onSend={handleSendMessage}
          disabled={!effectiveSelectedContact}
          placeholder={
            effectiveSelectedContact
              ? `Nhắn tin cho ${effectiveSelectedContact.fullName}...`
              : "Chọn người nhận để gửi tin nhắn..."
          }
        />
      </div>
    </div>
  );
}
