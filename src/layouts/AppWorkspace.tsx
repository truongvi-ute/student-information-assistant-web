import { useEffect, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/router";
import { useChatbot } from "@/contexts/ChatbotContext";
import { useAuth } from "@/contexts/AuthContext";
import { ConsultationProvider, useConsultation } from "@/contexts/ConsultationContext";
import { DocumentWorkspaceProvider } from "@/contexts/DocumentWorkspaceContext";
import { ChatbotConversationList } from "@/components/chatbot/ChatbotConversationList";
import { AdvisorConversationList } from "@/components/chat/AdvisorConversationList";
import { DocumentExplorerSidebar } from "@/components/documents/DocumentExplorerSidebar";
import { ChatIncomingToast } from "@/components/chat/ChatIncomingToast";
import { AppSidebar } from "@/components/navigation/AppSidebar";
import { AdvisorContactDialog } from "@/components/chat/AdvisorContactDialog";
import { useViewportTier } from "@/hooks/useViewportTier";
import { ROUTES } from "@/routes";
import { authStorage } from "@/utils/auth-storage";
import { AppLayout, useAppLayout } from "./AppLayout";

export function AppWorkspace({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const usesWorkspaceSocket =
    user?.role === "STUDENT" || user?.role === "ADVISOR" || user?.role === "ADMIN";
  const resolvedUserId =
    isAuthenticated && !isLoading
      ? String(user?.id || authStorage.getAccountId() || "")
      : "";

  return (
    <ConsultationProvider
      key={resolvedUserId || "guest"}
      enabled={isAuthenticated && !isLoading && usesWorkspaceSocket}
      currentUserId={resolvedUserId}
      currentUserRole={user?.role}
      isChatPageActive={router.pathname === ROUTES.PORTAL.CHAT}
    >
      <AppWorkspaceContent>{children}</AppWorkspaceContent>
    </ConsultationProvider>
  );
}

function AppWorkspaceContent({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { isDockCapable } = useViewportTier();
  const { clearConversations } = useChatbot();
  const {
    conversations,
    totalUnreadCount,
    selectedContact,
    isConversationsLoading,
    conversationsError,
    incomingToast,
    isDockOpen,
    openConsultationDock,
    closeConsultationDock,
    toggleConsultationDock,
    dismissIncomingToast,
    refreshConversations,
    handleSelectConversation,
    openConversationByPartner,
  } = useConsultation();

  useEffect(() => {
    const handleRouteChange = (url: string) => {
      const pathOnly = url.split("?")[0];
      if (pathOnly === ROUTES.PORTAL.CHAT || pathOnly.startsWith(`${ROUTES.PORTAL.CHAT}/`)) {
        dismissIncomingToast();
      }
    };
    router.events.on("routeChangeStart", handleRouteChange);
    return () => {
      router.events.off("routeChangeStart", handleRouteChange);
    };
  }, [dismissIncomingToast, router.events]);

  const handleLogout = () => {
    const role = user?.role?.toUpperCase();
    dismissIncomingToast();
    clearConversations();
    logout();
    void router.push(
      role === "ADMIN" || role === "ADVISOR" ? ROUTES.AUTH.LOGIN : ROUTES.PUBLIC.CHATBOT
    );
  };

  const isStudent = user?.role === "STUDENT";
  const canUseDirectChat = user?.role === "STUDENT" || user?.role === "ADVISOR";
  const workspaceDocRole =
    user?.role === "ADMIN" ? "ADMIN" : user?.role === "ADVISOR" ? "ADVISOR" : null;
  const isChatbotRoute = router.pathname === ROUTES.PUBLIC.CHATBOT;
  const isChatRoute = router.pathname === ROUTES.PORTAL.CHAT;
  const isDocumentsRoute =
    (workspaceDocRole === "ADMIN" && router.pathname === ROUTES.ADMIN.DOCUMENTS) ||
    (workspaceDocRole === "ADVISOR" && router.pathname === ROUTES.ADVISOR.DOCUMENTS);
  const canUseConsultationDock = isStudent && isDockCapable && isChatbotRoute;
  const showChatbotHistoryInSidebar = isStudent && (isChatbotRoute || isChatRoute);

  const handleSidebarConsultationClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!canUseConsultationDock) return;
    event.preventDefault();
    toggleConsultationDock();
  };

  const handleSidebarChatbotClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isDockOpen) return;
    if (isChatbotRoute) {
      event.preventDefault();
    }
    closeConsultationDock();
  };

  const toastSenderName = incomingToast
    ? conversations.find((c) => c.partnerId === incomingToast.partnerId)?.partnerName ||
      incomingToast.senderName
    : "";

  return (
    <DocumentWorkspaceProvider
      key={user?.id ?? "anon"}
      enabled={isDocumentsRoute}
      accountId={user?.id}
      role={workspaceDocRole}
    >
      <AppLayout
        variant={isDocumentsRoute ? "documents" : "default"}
        sidebar={({ isCollapsed, closeMobileSidebar, toggleSidebar }) => (
          <AppSidebar
            variant={isDocumentsRoute ? "documents" : "default"}
            currentUser={user}
            chatUnreadCount={canUseDirectChat ? totalUnreadCount : 0}
            isConsultationDockOpen={canUseConsultationDock && isDockOpen}
            onConsultationClick={
              canUseConsultationDock ? handleSidebarConsultationClick : undefined
            }
            onChatbotClick={isDockOpen ? handleSidebarChatbotClick : undefined}
            onLogout={handleLogout}
            isCollapsed={isCollapsed}
            onToggleCollapse={toggleSidebar}
            onNavigate={closeMobileSidebar}
          >
            {showChatbotHistoryInSidebar && (
              <ChatbotConversationList
                isCollapsed={isCollapsed}
                isChatbotRoute={isChatbotRoute}
                onSelect={closeMobileSidebar}
              />
            )}
            {isChatRoute && user?.role === "ADVISOR" && (
              <AdvisorConversationList
                role="ADVISOR"
                tone="light"
                conversations={conversations}
                selectedPartnerId={selectedContact?.accountId ?? null}
                onSelectConversation={(item) => {
                  handleSelectConversation(item);
                  closeMobileSidebar();
                }}
                isLoading={isConversationsLoading}
                error={conversationsError}
                onRetry={refreshConversations}
                isCollapsed={isCollapsed}
              />
            )}
            {isDocumentsRoute && (
              <DocumentExplorerSidebar
                isCollapsed={isCollapsed}
                onSelectScope={closeMobileSidebar}
                onExpandSidebar={toggleSidebar}
              />
            )}
          </AppSidebar>
        )}
      >
        {children}
        {isStudent && (isChatRoute || isChatbotRoute) && <ConsultationDialog />}
        {canUseDirectChat && !isChatRoute && !(canUseConsultationDock && isDockOpen) && incomingToast && (
          <ChatIncomingToast
            toast={{ ...incomingToast, senderName: toastSenderName }}
            onDismiss={dismissIncomingToast}
            onOpen={(toast) => {
              openConversationByPartner(toast.partnerId, toastSenderName, toast.senderRole);
              dismissIncomingToast();
              if (canUseConsultationDock) {
                openConsultationDock();
              } else {
                void router.push(ROUTES.PORTAL.CHAT);
              }
            }}
          />
        )}
      </AppLayout>
    </DocumentWorkspaceProvider>
  );
}

function ConsultationDialog() {
  const { closeMobileSidebar } = useAppLayout();
  const {
    conversations,
    isAdvisorDialogOpen,
    setIsAdvisorDialogOpen,
    handleSelectAdvisorFromDialog,
  } = useConsultation();

  return (
    <AdvisorContactDialog
      open={isAdvisorDialogOpen}
      onClose={() => setIsAdvisorDialogOpen(false)}
      onSelectAdvisor={(advisor) => {
        handleSelectAdvisorFromDialog(advisor);
        closeMobileSidebar();
      }}
      existingAdvisorIds={conversations.map((conversation) => conversation.partnerId)}
    />
  );
}
