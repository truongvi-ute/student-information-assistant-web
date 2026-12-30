import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  Loader2,
  MessageUser,
  PanelLeft,
  Plus,
  X,
} from "@/components/icons/hugeicons";
import { useAppLayout } from "@/layouts/AppLayout";
import { ROUTES } from "@/routes";
import { ConsultationDock } from "@/components/chat/ConsultationDock";
import { BotAvatar } from "@/components/shared/BotAvatar";
import { ChatbotComposer } from "./ChatbotComposer";
import { DocumentHighlightViewerModal } from "./DocumentHighlightViewerModal";
import { ForwardToAdvisorModal } from "./ForwardToAdvisorModal";
import { MarkdownMessage } from "./MarkdownMessage";
import { RagThinkingIndicator } from "./RagThinkingIndicator";
import { groupCitationsByDocument, ReferencePanel } from "./ReferencePanel";
import { useAuth } from "@/contexts/AuthContext";
import { useChatbot } from "@/contexts/ChatbotContext";
import { useConsultation } from "@/contexts/ConsultationContext";
import { useViewportTier } from "@/hooks/useViewportTier";
import type { ChatContact } from "@/types/chat";
import type { AiCitationResponse, ChatbotMessage } from "@/types/chatbot";

function formatChatbotTime(isoString?: string): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const RESEARCH_DESK_GROUPS = [
  {
    topic: "Tiểu luận & Khóa luận",
    prompts: [
      "Em cần tích lũy bao nhiêu tín chỉ để được đăng ký khóa luận tốt nghiệp?",
      "Em có thể thực tập tốt nghiệp và làm khóa luận trong cùng một học kỳ không?",
    ],
  },
  {
    topic: "Tiếng Anh & Chứng chỉ",
    prompts: [
      "Nộp chứng chỉ tiếng Anh từ học kỳ nào thì bị trừ điểm quy đổi và mỗi học kỳ bị trừ bao nhiêu điểm?",
      "Cần đạt tối thiểu bao nhiêu điểm TOEIC để được quy đổi 10 điểm cho cả 5 học phần Anh văn?",
    ],
  },
  {
    topic: "Học vụ & Tốt nghiệp",
    prompts: [
      "Ngoài các đợt xét tốt nghiệp định kỳ, trường tổ chức xét tốt nghiệp sớm vào những tháng nào?",
      "Sinh viên Khoa CNTT cần tích lũy bao nhiêu điểm Chuyên đề doanh nghiệp để hoàn thành học phần?",
    ],
  },
] as const;

export function ChatbotContainer() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const isAdmin = user?.role?.toUpperCase() === "ADMIN";
  const { isSidebarOpen, openSidebar } = useAppLayout();
  const { isDockCapable, isWideDesktop } = useViewportTier();
  const {
    isDockOpen,
    openConsultationDock,
    closeConsultationDock,
    handleSelectAdvisorFromDialog,
    refreshConversations,
  } = useConsultation();
  const isStudentDockEnabled = user?.role === "STUDENT" && isDockCapable;
  const {
    activeConversation,
    canUseChatbot,
    isAuthLoading,
    authPromptReason,
    guestSession,
    isLoadingMessages,
    isLoadingOlderMessages,
    messagesError,
    loadOlderMessages,
    isSending,
    sendError,
    clearSendError,
    activeCitations,
    selectCitationsForMessage,
    createConversation,
    sendQuestion,
    setDraft,
    getScrollPosition,
    saveScrollPosition,
  } = useChatbot();
  const messages = activeConversation?.messages;
  const messageCount = messages?.length || 0;
  const headerTitle =
    messageCount > 0 && activeConversation?.title?.trim()
      ? activeConversation.title
      : "Hội thoại AI";
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const effectiveReferenceOpen =
    isReferenceOpen && !(isStudentDockEnabled && isDockOpen);

  const openReferencePanel = () => {
    if (isStudentDockEnabled) {
      closeConsultationDock();
    }
    setIsReferenceOpen(true);
  };

  const toggleReferencePanel = () => {
    if (effectiveReferenceOpen) {
      setIsReferenceOpen(false);
      return;
    }
    openReferencePanel();
  };

  const handleOpenConsultation = (event?: MouseEvent<HTMLAnchorElement>) => {
    if (!isStudentDockEnabled) return;
    event?.preventDefault();
    setIsReferenceOpen(false);
    openConsultationDock();
  };
  const [previewDocument, setPreviewDocument] = useState<{
    documentId: string;
    sourceTitle: string;
    originalFilename?: string | null;
    hitChunks: AiCitationResponse[];
    focusedChunk?: AiCitationResponse | null;
  } | null>(null);
  const [forwardingTarget, setForwardingTarget] = useState<{
    aiMessage: ChatbotMessage;
    questionContent: string | null;
  } | null>(null);

  const handleForwardSuccess = (advisor: ChatContact) => {
    setForwardingTarget(null);
    handleSelectAdvisorFromDialog(advisor);
    refreshConversations({ silent: true });
    if (isStudentDockEnabled) {
      setIsReferenceOpen(false);
      openConsultationDock("thread");
    } else {
      void router.push(ROUTES.PORTAL.CHAT);
    }
  };
  const contentRef = useRef<HTMLDivElement>(null);
  const previousView = useRef<{
    id: string | undefined;
    count: number;
    sending: boolean;
  } | null>(null);
  const prependAnchorRef = useRef<{
    height: number;
    top: number;
    count: number;
  } | null>(null);
  const appliedQueryRef = useRef(false);

  useEffect(() => {
    if (!router.isReady || appliedQueryRef.current || !canUseChatbot) return;
    const raw = router.query.q;
    if (typeof raw === "string" && raw.trim()) {
      appliedQueryRef.current = true;
      setDraft(raw.trim());
    }
  }, [router.isReady, router.query.q, canUseChatbot, setDraft]);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    const id = activeConversation?.id;
    const previous = previousView.current;

    if (!previous || previous.id !== id) {
      prependAnchorRef.current = null;
      content.scrollTop = id ? getScrollPosition(id) ?? content.scrollHeight : 0;
      previousView.current = { id, count: messageCount, sending: isSending };
      return;
    }

    const snap = prependAnchorRef.current;
    if (snap) {
      if (messageCount > snap.count) {
        prependAnchorRef.current = null;
        content.scrollTop = snap.top + (content.scrollHeight - snap.height);
        previousView.current = { id, count: messageCount, sending: isSending };
        return;
      }
      if (!isLoadingOlderMessages) {
        prependAnchorRef.current = null;
      }
    }

    if (
      messageCount > previous.count ||
      (isSending && !previous.sending)
    ) {
      content.scrollTop = content.scrollHeight;
    } else {
      content.scrollTop = id ? getScrollPosition(id) ?? content.scrollHeight : 0;
    }
    previousView.current = { id, count: messageCount, sending: isSending };
  }, [
    activeConversation?.id,
    messageCount,
    isSending,
    isLoadingOlderMessages,
    getScrollPosition,
  ]);

  const handleLoadOlderMessages = () => {
    const content = contentRef.current;
    if (content) {
      prependAnchorRef.current = {
        height: content.scrollHeight,
        top: content.scrollTop,
        count: messageCount,
      };
    }
    void loadOlderMessages();
  };

  const isNonStudent = !isAuthLoading && authPromptReason === "non-student";

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 bg-white">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col chatbot-stage-bg">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--border-card)] bg-white/90 backdrop-blur-md px-4 sm:px-6">
          {!isSidebarOpen && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={openSidebar}
              aria-label="Mở danh sách"
              className="h-10 w-10 text-[#3B4D66] hover:bg-[#EEF3FA] md:hidden"
            >
              <PanelLeft className="h-5 w-5" />
            </Button>
          )}
          <BotAvatar size={36} className="h-8 w-8 sm:h-9 sm:w-9" />
          <div className="min-w-0 flex-1">
            <h1
              title={headerTitle}
              className="font-display truncate text-[15px] font-bold tracking-[-0.015em] leading-snug text-[#0B1A33]"
            >
              {headerTitle}
            </h1>
            <p className="truncate text-[12.5px] leading-tight text-[#4E617D]">
              Tra cứu quy chế có trích dẫn nguồn
            </p>
          </div>
          {!isNonStudent && (
            <div className="flex shrink-0 items-center gap-2">
              {!isSidebarOpen && authPromptReason === null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canUseChatbot || isSending}
                  onClick={createConversation}
                  title="Hội thoại mới"
                  aria-label="Hội thoại mới"
                  className="h-9 gap-1.5 rounded-[var(--radius-sm)] border-[var(--border-card-flat)] px-2.5 sm:px-3 text-[13px] font-medium text-[#3B4D66] shadow-none hover:border-[#0E4DA4] hover:bg-[#E7EFFB]/70 hover:text-[#0E4DA4] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Hội thoại mới</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleReferencePanel}
                aria-label="Nguồn thông tin"
                aria-expanded={effectiveReferenceOpen}
                className={`relative h-9 gap-1.5 rounded-[var(--radius-sm)] border-[var(--border-card-flat)] px-3 text-[13px] font-medium shadow-none ${
                  effectiveReferenceOpen
                    ? "bg-[#E7EFFB] text-[#0E4DA4] border-[#BFD6F6]"
                    : "text-[#3B4D66]"
                }`}
              >
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Nguồn thông tin</span>
                {activeCitations.length > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--cobalt-start)] px-1.5 text-[12px] font-semibold text-white tabular-nums">
                    {groupCitationsByDocument(activeCitations).length}
                  </span>
                )}
              </Button>
            </div>
          )}
        </header>

        {!isAuthLoading &&
          authPromptReason === "guest" &&
          (guestSession.isLoading || guestSession.remainingTurns > 0) && (
            <div className="shrink-0 border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 sm:px-6">
              <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 text-xs text-[#1E3A8A]">
                <span>
                  {guestSession.isLoading
                    ? "Đang kiểm tra phiên khách..."
                    : `Chế độ khách · Còn ${guestSession.remainingTurns}/${guestSession.maxTurns} lượt hỏi (lịch sử không được lưu dài hạn)`}
                </span>
                <div className="flex items-center gap-3 font-medium">
                  <Link href={ROUTES.AUTH.LOGIN} className="text-[#1D4ED8] hover:underline">
                    Đăng nhập
                  </Link>
                  <span aria-hidden="true" className="text-[#93C5FD]">
                    ·
                  </span>
                  <Link href={ROUTES.AUTH.REGISTER} className="text-[#1D4ED8] hover:underline">
                    Đăng ký
                  </Link>
                </div>
              </div>
            </div>
          )}

        <div
          ref={contentRef}
          onScroll={(event) => {
            if (activeConversation) {
              saveScrollPosition(
                activeConversation.id,
                event.currentTarget.scrollTop
              );
            }
          }}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        >
          <div className="mx-auto max-w-4xl space-y-5">
            {isNonStudent ? (
              <div className="mx-auto max-w-xl rounded-[var(--radius-md)] border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)]/80 p-5 text-sm text-[var(--citation-amber-text)]">
                <p className="font-semibold">
                  Trợ lý AI chỉ dành cho tài khoản Sinh viên và Khách.
                </p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed">
                  {isAdmin
                    ? "Tài khoản Quản trị viên không sử dụng Chatbot AI. Bạn có thể chuyển sang Kho tài liệu hoặc Quản lý người dùng để làm việc."
                    : "Tài khoản Tư vấn viên không sử dụng Chatbot AI. Bạn có thể chuyển sang Tư vấn trực tiếp hoặc Quản lý tài liệu để hỗ trợ sinh viên."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {isAdmin ? (
                    <>
                      <Link
                        href={ROUTES.ADMIN.DOCUMENTS}
                        className="inline-flex items-center rounded-[var(--radius-sm)] bg-[#0E4DA4] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0A3C82]"
                      >
                        Kho tài liệu
                      </Link>
                      <Link
                        href={ROUTES.ADMIN.USERS}
                        className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--citation-amber-border)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--citation-amber-text)] hover:bg-white/80"
                      >
                        Quản lý người dùng
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href={ROUTES.PORTAL.CHAT}
                        className="inline-flex items-center rounded-[var(--radius-sm)] bg-[#0E4DA4] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0A3C82]"
                      >
                        Tư vấn trực tiếp
                      </Link>
                      <Link
                        href={ROUTES.ADVISOR.DOCUMENTS}
                        className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--citation-amber-border)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--citation-amber-text)] hover:bg-white/80"
                      >
                        Quản lý tài liệu
                      </Link>
                    </>
                  )}
                </div>
              </div>
            ) : isLoadingMessages ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-[var(--ink-muted-hero)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--cobalt-start)]" />
                <span>Đang tải lịch sử hội thoại...</span>
              </div>
            ) : messagesError ? (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] p-4 text-[13px] text-[var(--status-error-fg)]"
              >
                {messagesError}
              </div>
            ) : messageCount === 0 ? (
              <div className="mx-auto max-w-3xl py-2 sm:py-6">
                <div className="rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-6 sm:p-8">
                  <div className="flex flex-col gap-2 border-b border-[var(--border-row)] pb-6 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.02em] leading-[1.2] text-[var(--ink-950)]">
                        Bàn tra cứu học vụ HCMUTE
                      </h2>
                      <p className="mt-1.5 text-[15px] leading-[1.55] text-[var(--ink-muted-hero)]">
                        Đặt câu hỏi bằng tiếng Việt để đối chiếu điều khoản quy chế kèm trang tài liệu gốc.
                      </p>
                    </div>
                  </div>

                  {/* 3 Curated Subject Columns separated by dividers (zero nested card boxes) */}
                  <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#DCE4F0]">
                    {RESEARCH_DESK_GROUPS.map((group, colIdx) => (
                      <div
                        key={group.topic}
                        className={
                          colIdx === 0
                            ? "md:pr-5"
                            : colIdx === 1
                              ? "md:px-5"
                              : "md:pl-5"
                        }
                      >
                        <h3 className="font-display text-[13px] font-semibold text-[#0E4DA4]">
                          {group.topic}
                        </h3>
                        <ul className="mt-3 divide-y divide-[#DCE4F0]/80">
                          {group.prompts.map((question) => (
                            <li key={question} className="py-1.5">
                                <button
                                  type="button"
                                  disabled={!canUseChatbot || isSending}
                                  onClick={() => void sendQuestion(question)}
                                  className="group flex w-full items-start justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-2 text-left text-[14px] leading-[1.5] text-[var(--ink-950)] transition-colors duration-[120ms] hover:bg-[var(--surface-mist)] disabled:cursor-not-allowed disabled:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                                >
                                <span>{question}</span>
                                <ArrowUpRight
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B6E8A] opacity-70 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0E4DA4] group-hover:opacity-100"
                                  aria-hidden="true"
                                />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  {authPromptReason === null && (
                    <div className="mt-8 border-t border-[#DCE4F0] pt-4 text-[13px] text-[#4E617D]">
                      Cần trao đổi hồ sơ cá nhân hoặc xác nhận trực tiếp?{" "}
                      <Link
                        href={ROUTES.PORTAL.CHAT}
                        onClick={handleOpenConsultation}
                        className="font-semibold text-[#0E4DA4] hover:underline"
                      >
                        Chuyển sang Tư vấn trực tiếp →
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                role="log"
                aria-label="Nội dung hội thoại AI"
                className="space-y-5"
              >
                {activeConversation?.hasNext && (
                  <div className="flex justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLoadingOlderMessages}
                      onClick={handleLoadOlderMessages}
                      className="text-[13px]"
                    >
                      {isLoadingOlderMessages ? "Đang tải..." : "Tải tin nhắn cũ hơn"}
                    </Button>
                  </div>
                )}

                {messages?.map((message) => {
                  const formattedTime = formatChatbotTime(message.sentAt);
                  if (message.role === "user") {
                    return (
                      <motion.div
                        key={message.id}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.16,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex flex-col items-end"
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[12px] text-[var(--ink-subtle)]">
                          <span className="text-[13px] font-bold text-[var(--ink-950)]">
                            Bạn
                          </span>
                          {formattedTime && (
                            <span className="tabular-nums">· {formattedTime}</span>
                          )}
                        </div>
                        <div
                          className={`w-fit max-w-[82%] sm:max-w-[min(75%,560px)] rounded-[var(--radius-bubble)] rounded-tr-[var(--radius-bubble-tail)] bg-[var(--cobalt-start)] px-3.5 py-2.5 text-[15px] leading-[1.5] text-white ${
                            message.isPending ? "opacity-75" : ""
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words">
                            {message.content}
                          </div>
                        </div>
                      </motion.div>
                    );
                  }

                  const groupedSources = groupCitationsByDocument(
                    message.citations
                  );

                  return (
                    <motion.div
                      key={message.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.16,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="flex items-start gap-2.5 sm:gap-3"
                    >
                      <BotAvatar size={36} className="mt-0.5 h-8 w-8 sm:h-9 sm:w-9" />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-bold text-[var(--ink-950)]">
                            SIA
                          </span>
                          <span className="rounded-[var(--radius-xs)] bg-[var(--avatar-cobalt-bg)] px-1.5 py-0.5 text-[11.5px] font-semibold text-[var(--avatar-cobalt-fg)]">
                            Trợ lý AI
                          </span>
                          {formattedTime && (
                            <span className="text-[12px] text-[var(--ink-subtle)] tabular-nums">
                              · {formattedTime}
                            </span>
                          )}
                        </div>
                        <div className="w-full pt-0.5 text-[15px] leading-[1.6] text-[var(--ink-950)]">
                        <MarkdownMessage content={message.content} />
                        {groupedSources.length > 0 && (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-row)] pt-3">
                            {groupedSources.map((group) => (
                              <button
                                key={group.key}
                                type="button"
                                onClick={() => {
                                  selectCitationsForMessage(message.id);
                                  if (group.documentId) {
                                    setPreviewDocument({
                                      documentId: group.documentId,
                                      sourceTitle: group.sourceTitle,
                                      originalFilename: group.originalFilename,
                                      hitChunks: group.chunks,
                                      focusedChunk: group.chunks[0] ?? null,
                                    });
                                  } else {
                                    openReferencePanel();
                                  }
                                }}
                                title={group.sourceTitle}
                                className="flex min-h-11 w-full min-w-0 max-w-full items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)] px-3 py-2 text-left text-[13px] text-[var(--citation-amber-text)] transition-colors duration-[120ms] hover:bg-[#FDE68A]/80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] sm:w-auto sm:max-w-sm"
                              >
                                <BookOpen
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                                  aria-hidden="true"
                                />
                                <span className="min-w-0">
                                  <span className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-semibold">
                                      {group.documentId ? "Mở tài liệu" : "Xem nguồn"}
                                    </span>
                                    <span className="text-xs tabular-nums">
                                      {group.chunks.length} đoạn trích
                                    </span>
                                  </span>
                                  <span className="line-clamp-2 [overflow-wrap:anywhere]">
                                    {group.sourceTitle}
                                  </span>
                                </span>
                              </button>
                            ))}

                            <button
                              type="button"
                              onClick={() => {
                                selectCitationsForMessage(message.id);
                                openReferencePanel();
                              }}
                              className="px-2 py-1 text-[13px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                            >
                              Danh sách nguồn ({groupedSources.length})
                            </button>
                          </div>
                        )}
                        {authPromptReason === null && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={!message.replyToMessageId}
                              title={
                                message.replyToMessageId
                                  ? "Chuyển tiếp câu hỏi và câu trả lời tới tư vấn viên"
                                  : "Câu trả lời cũ chưa liên kết câu hỏi nên không thể chuyển tiếp"
                              }
                              onClick={() => {
                                if (!message.replyToMessageId) return;
                                const linkedQuestion = messages?.find(
                                  (item) => item.id === message.replyToMessageId,
                                );
                                setForwardingTarget({
                                  aiMessage: message,
                                  questionContent: linkedQuestion?.content ?? null,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[#DCE4F0] bg-white px-2.5 py-1 text-[12.5px] font-medium text-[#3B4D66] transition-colors hover:border-[#0E4DA4] hover:bg-[#E7EFFB]/70 hover:text-[#0E4DA4] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                            >
                              <MessageUser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Chuyển tiếp tới tư vấn viên</span>
                            </button>
                            {!message.replyToMessageId && (
                              <span className="text-[11.5px] text-[var(--ink-subtle)]">
                                Tin nhắn cũ không khả dụng để chuyển tiếp
                              </span>
                            )}
                          </div>
                        )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {isSending && <RagThinkingIndicator />}
              </div>
            )}

            {sendError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-error-fg)]"
              >
                <span>{sendError}</span>
                <button
                  type="button"
                  onClick={clearSendError}
                  aria-label="Đóng thông báo lỗi"
                  className="shrink-0 rounded p-0.5 hover:bg-[#FEE2E2]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {!isAuthLoading &&
          authPromptReason === "guest" &&
          !guestSession.isLoading &&
          guestSession.remainingTurns <= 0 && (
            <div className="shrink-0 px-4 pt-2 sm:px-6">
              <div className="mx-auto max-w-3xl rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-sm text-[#1E3A8A]">
                <p className="font-medium">
                  Bạn đã dùng hết {guestSession.maxTurns} lượt hỏi miễn phí trong phiên hiện tại.
                </p>
                <p className="mt-1 text-xs text-[#1E40AF]">
                  Đăng nhập hoặc đăng ký tài khoản Sinh viên để tiếp tục đặt câu hỏi không giới hạn và lưu lịch sử tra cứu.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    href={ROUTES.AUTH.LOGIN}
                    className="inline-flex items-center rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF]"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href={ROUTES.AUTH.REGISTER}
                    className="inline-flex items-center rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]"
                  >
                    Đăng ký tài khoản Sinh viên
                  </Link>
                </div>
              </div>
            </div>
          )}

        {!isNonStudent && <ChatbotComposer />}
      </main>

      <AnimatePresence>
        {effectiveReferenceOpen && !isNonStudent && (
          <motion.div
            key="chatbot-reference-panel"
            initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, x: 16 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.2,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute inset-0 z-10 bg-white @[960px]:static @[960px]:w-72 @[960px]:shrink-0"
          >
            <ReferencePanel
              citations={activeCitations}
              onClose={() => setIsReferenceOpen(false)}
              onOpenDocument={(group, focusedChunk) => {
                if (!group.documentId) return;
                setPreviewDocument({
                  documentId: group.documentId,
                  sourceTitle: group.sourceTitle,
                  originalFilename: group.originalFilename,
                  hitChunks: group.chunks,
                  focusedChunk: focusedChunk ?? null,
                });
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {isStudentDockEnabled && (
        <ConsultationDock isWideDesktop={isWideDesktop} />
      )}

      {previewDocument && (
        <DocumentHighlightViewerModal
          key={`${previewDocument.documentId}-${previewDocument.focusedChunk?.chunkReference ?? "all"}`}
          documentId={previewDocument.documentId}
          sourceTitle={previewDocument.sourceTitle}
          originalFilename={previewDocument.originalFilename}
          hitChunks={previewDocument.hitChunks}
          focusedChunk={previewDocument.focusedChunk}
          onClose={() => setPreviewDocument(null)}
        />
      )}

      {forwardingTarget && (
        <ForwardToAdvisorModal
          key={forwardingTarget.aiMessage.id}
          open={true}
          onClose={() => setForwardingTarget(null)}
          sourceAiMessage={forwardingTarget.aiMessage}
          sourceQuestionContent={forwardingTarget.questionContent}
          onSuccess={handleForwardSuccess}
        />
      )}
    </div>
  );
}
