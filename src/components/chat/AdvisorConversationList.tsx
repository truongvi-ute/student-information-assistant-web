import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MessageSquare, Search, UserPlus, X } from "@/components/icons/hugeicons";
import { useConsultation } from "@/contexts/ConsultationContext";
import type { ChatConversationItem } from "@/types/chat";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ConversationMenu } from "./ConversationMenu";

type ConversationFilterMode = "ALL" | "UNREAD";

interface AdvisorConversationListProps {
  role?: "STUDENT" | "ADVISOR";
  tone?: "light" | "navy";
  conversations: ChatConversationItem[];
  selectedPartnerId: string | null;
  onSelectConversation: (item: ChatConversationItem) => void;
  onOpenAdvisorDialog?: () => void;
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
  isCollapsed?: boolean;
  layoutIdPrefix?: string;
}

function formatConversationTime(isoString?: string) {
  if (!isoString) return "";
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round(
      (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) {
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      return `${hours}:${minutes}`;
    }

    if (diffDays === 1) {
      return "Hôm qua";
    }

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}`;
  } catch {
    return "";
  }
}

export function AdvisorConversationList({
  role = "STUDENT",
  tone = "light",
  conversations,
  selectedPartnerId,
  onSelectConversation,
  onOpenAdvisorDialog,
  isLoading,
  error,
  onRetry,
  isCollapsed = false,
  layoutIdPrefix = "advisor-list",
}: AdvisorConversationListProps) {
  const { searchTerm, setSearchTerm, avatarRevision } = useConsultation();
  const [filterMode, setFilterMode] = useState<ConversationFilterMode>("ALL");
  const shouldReduceMotion = useReducedMotion();

  const isStudent = role === "STUDENT";
  const isNavy = tone === "navy";
  const unreadConversationsCount = conversations.filter(
    (item) => (item.unreadCount ?? 0) > 0
  ).length;
  const effectiveFilterMode: ConversationFilterMode =
    unreadConversationsCount > 0 ? filterMode : "ALL";

  const searchPlaceholder = isStudent
    ? "Tìm cố vấn, khoa, nội dung..."
    : "Tìm sinh viên, nội dung...";

  const query = searchTerm.trim().toLowerCase();
  const filteredConversations = conversations.filter((item) => {
    if (effectiveFilterMode === "UNREAD" && (item.unreadCount ?? 0) <= 0) {
      return false;
    }
    if (!query) return true;

    const matchName = item.partnerName.toLowerCase().includes(query);
    const matchDepartment =
      isStudent && (item.partnerDepartment ?? "").toLowerCase().includes(query);
    const matchMessage = (item.lastMessage ?? "").toLowerCase().includes(query);
    return matchName || matchDepartment || matchMessage;
  });

  const handleResetFilters = () => {
    setSearchTerm("");
    setFilterMode("ALL");
  };

  if (isCollapsed) {
    return (
      <div className="flex flex-col items-center gap-2 py-2 w-full">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton
              key={i}
              className={`w-10 h-10 rounded-full ${isNavy ? "bg-white/15" : ""}`}
            />
          ))
        ) : (
          filteredConversations.map((conv) => {
            const isSelected = selectedPartnerId === conv.partnerId;
            const unreadCount = conv.unreadCount ?? 0;

            return (
              <div
                key={conv.conversationId || conv.partnerId}
                className="relative group"
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv)}
                  title={`${conv.partnerName}${
                    isStudent && conv.partnerDepartment ? ` (${conv.partnerDepartment})` : ""
                  }`}
                  aria-label={conv.partnerName}
                  aria-current={isSelected ? "true" : undefined}
                  className={`relative flex items-center justify-center p-1.5 rounded-[var(--radius-md)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                    isNavy
                      ? `focus-visible:ring-[#38BDF8] ${
                          isSelected
                            ? "bg-white/15 ring-1 ring-white/20"
                            : "hover:bg-white/10"
                        }`
                      : `focus-visible:ring-[#0E4DA4] ${
                          isSelected
                            ? "bg-[#D9E7FB] ring-1 ring-[#B3CEF5]"
                            : "hover:bg-[#EEF4FC]"
                        }`
                  }`}
                >
                  <UserAvatar
                    name={conv.partnerName}
                    accountId={conv.partnerId}
                    avatarRevision={avatarRevision}
                    seed={conv.partnerId}
                    role={conv.partnerRole}
                    size="md"
                    tone={tone}
                    isSelected={isSelected}
                    showAdvisorRing={!isSelected && !isNavy}
                  />
                  {unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} tin chưa đọc`}
                      className={`absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-[var(--radius-xs)] text-[10px] font-bold ring-2 tabular-nums ${
                        isNavy
                          ? "bg-[#F8FBFF] text-[#08152B] ring-[#0A1A36]"
                          : "bg-[#0E4DA4] text-white ring-white"
                      }`}
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    );
  }

  const hasActiveFilter = query.length > 0 || effectiveFilterMode === "UNREAD";

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col ${
        isNavy ? "bg-transparent text-[#F8FBFF]" : "bg-[#F8FAFD]"
      }`}
    >
      {/* Search + Conditional Unread Filter */}
      <div
        className={`space-y-2 border-b p-3.5 ${
          isNavy
            ? "border-white/10 bg-transparent"
            : "border-[var(--border-card)] bg-[#F8FAFD]"
        }`}
      >
        <div className="relative">
          <Search
            className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
              isNavy ? "text-[#C8D7EC]" : "text-[var(--ink-subtle)]"
            }`}
            aria-hidden="true"
          />
          <Input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className={`pl-[38px] ${searchTerm ? "pr-8" : "pr-3"} rounded-[var(--radius-sm)] h-9 text-[13px] shadow-none ${
              isNavy
                ? "border-white/15 bg-white/8 text-[#F8FBFF] placeholder:text-[#9FB4D1] focus-visible:bg-white/14 focus-visible:border-[#38BDF8] focus-visible:ring-2 focus-visible:ring-[#38BDF8]/40"
                : "bg-white border-[var(--border-card-flat)] text-[#0B1A33] placeholder:text-[var(--ink-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]/40 focus-visible:border-[var(--cobalt-start)]"
            }`}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-[var(--radius-xs)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                isNavy
                  ? "text-[#C8D7EC] hover:bg-white/12 hover:text-white focus-visible:ring-[#38BDF8]"
                  : "text-[var(--ink-subtle)] hover:bg-[#E7EFFB] hover:text-[#0E4DA4] focus-visible:ring-[#0E4DA4]"
              }`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {unreadConversationsCount > 0 && (
          <div
            role="tablist"
            aria-label="Lọc hội thoại tư vấn"
            className={`grid grid-cols-2 rounded-[var(--radius-sm)] p-1 border ${
              isNavy
                ? "bg-white/8 border-white/12"
                : "bg-[#EEF3FA] border-[var(--border-card)]"
            }`}
          >
            {(
              [
                { id: "ALL", label: "Tất cả" },
                { id: "UNREAD", label: `Chưa đọc (${unreadConversationsCount})` },
              ] as const
            ).map((tab) => {
              const isActive = effectiveFilterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilterMode(tab.id)}
                  className={`relative z-10 flex items-center justify-center rounded-[var(--radius-xs)] px-2 py-1 text-[12px] font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                    isNavy
                      ? `focus-visible:ring-[#38BDF8] ${
                          isActive
                            ? "text-[#F8FBFF]"
                            : "text-[#C8D7EC] hover:text-white"
                        }`
                      : `focus-visible:ring-[#0E4DA4] ${
                          isActive
                            ? "text-[#0A3C82]"
                            : "text-[#4E617D] hover:text-[#0B1A33]"
                        }`
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${layoutIdPrefix}-filter-pill`}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className={`absolute inset-0 -z-10 rounded-[var(--radius-xs)] ${
                        isNavy
                          ? "bg-white/18 ring-1 ring-white/15"
                          : "bg-white ring-1 ring-[var(--border-card-flat)]"
                      }`}
                    />
                  )}
                  <span className="truncate tabular-nums">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Conversation List */}
      <div
        className={`flex-1 overflow-y-auto p-2 space-y-1 ${
          isNavy ? "bg-transparent" : "bg-[#F8FAFD]"
        }`}
      >
        {error ? (
          <div
            className={`rounded-[var(--radius-md)] border p-4 m-1 text-center space-y-2.5 ${
              isNavy
                ? "border-red-400/30 bg-red-500/15"
                : "border-[var(--border-card-flat)] bg-white"
            }`}
          >
            <p
              className={`text-[13px] font-medium ${
                isNavy ? "text-[#FECACA]" : "text-[#C81E1E]"
              }`}
            >
              {error}
            </p>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className={`h-8 rounded-[var(--radius-sm)] shadow-none cursor-pointer ${
                  isNavy
                    ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                    : "border-[var(--border-card-flat)] text-[#0E4DA4] hover:bg-[#E7EFFB]"
                }`}
              >
                Thử lại
              </Button>
            )}
          </div>
        ) : isLoading ? (
          <div className="space-y-1.5 p-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 p-2.5 rounded-[var(--radius-md)]">
                <Skeleton
                  className={`w-10 h-10 rounded-full shrink-0 ${
                    isNavy ? "bg-white/15" : ""
                  }`}
                />
                <div className="flex-1 space-y-2 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className={`h-4 w-2/3 ${isNavy ? "bg-white/15" : ""}`} />
                    <Skeleton className={`h-3 w-10 ${isNavy ? "bg-white/15" : ""}`} />
                  </div>
                  <Skeleton className={`h-3 w-1/2 ${isNavy ? "bg-white/12" : ""}`} />
                  <Skeleton className={`h-3 w-5/6 ${isNavy ? "bg-white/12" : ""}`} />
                </div>
              </div>
            ))}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center space-y-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                isNavy
                  ? "bg-white/12 text-[#38BDF8]"
                  : "bg-[#E7EFFB] text-[#0E4DA4]"
              }`}
            >
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p
                className={`text-[13px] font-semibold ${
                  isNavy ? "text-[#F8FBFF]" : "text-[#0B1A33]"
                }`}
              >
                {hasActiveFilter
                  ? "Không tìm thấy hội thoại phù hợp"
                  : isStudent
                  ? "Chưa có hội thoại tư vấn"
                  : "Chưa có sinh viên nhắn tin"}
              </p>
              <p
                className={`text-[12px] leading-[1.45] ${
                  isNavy ? "text-[#C8D7EC]" : "text-[#4E617D]"
                }`}
              >
                {hasActiveFilter
                  ? "Thử xóa bộ lọc hoặc nhập từ khóa khác."
                  : isStudent
                  ? "Chọn cố vấn phụ trách để bắt đầu trao đổi trực tiếp."
                  : "Các câu hỏi mới từ sinh viên sẽ hiển thị tại đây."}
              </p>
            </div>
            {hasActiveFilter ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className={`h-8 rounded-lg text-[12px] font-semibold cursor-pointer ${
                  isNavy
                    ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                    : "border-[#D3DFF0] bg-white text-[#0E4DA4] hover:bg-[#E7EFFB]"
                }`}
              >
                Xóa bộ lọc
              </Button>
            ) : (
              isStudent &&
              onOpenAdvisorDialog && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onOpenAdvisorDialog}
                  className="h-8 gap-1.5 rounded-[var(--radius-sm)] bg-[#E7EFFB] text-[12px] font-semibold text-[#0E4DA4] shadow-none hover:bg-[#0E4DA4] hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Liên hệ cố vấn</span>
                </Button>
              )
            )}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isSelected = selectedPartnerId === conv.partnerId;
            const timeStr = formatConversationTime(conv.lastMessageAt);
            const unreadCount = conv.unreadCount ?? 0;
            const isUnread = unreadCount > 0;

            return (
              <div key={conv.conversationId || conv.partnerId} className="relative">
              <button
                type="button"
                onClick={() => onSelectConversation(conv)}
                aria-current={isSelected ? "true" : undefined}
                className={`group relative w-full text-left pl-3 pr-11 py-2.5 rounded-[var(--radius-md)] flex items-start gap-3 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  isNavy
                    ? `focus-visible:ring-[#38BDF8] ${
                        isSelected
                          ? "bg-white/14 ring-1 ring-white/15 text-[#F8FBFF]"
                          : "hover:bg-white/8 text-[#F8FBFF]"
                      }`
                    : `focus-visible:ring-[#0E4DA4] ${
                        isSelected
                          ? "bg-[#D9E7FB] ring-1 ring-[#B3CEF5] text-[#0A3C82]"
                          : "hover:bg-[#EEF4FC] text-[#0B1A33]"
                      }`
                }`}
              >
                <div className="relative shrink-0 mt-0.5">
                  <UserAvatar
                    name={conv.partnerName}
                    accountId={conv.partnerId}
                    avatarRevision={avatarRevision}
                    seed={conv.partnerId}
                    role={conv.partnerRole}
                    size="lg"
                    tone={tone}
                    isSelected={isSelected}
                    isUnread={isUnread}
                    showAdvisorRing={!isSelected && !isNavy}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  {/* Line 1: Partner Name + Timestamp */}
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`truncate text-[14px] leading-[1.35] ${
                        isNavy
                          ? isUnread || isSelected
                            ? "font-bold text-[#F8FBFF]"
                            : "font-semibold text-[#F8FBFF]"
                          : isUnread
                            ? "font-bold text-[#0B1A33]"
                            : isSelected
                              ? "font-semibold text-[#0A3C82]"
                              : "font-semibold text-[#0B1A33]"
                      }`}
                    >
                      {conv.partnerName}
                    </span>
                    {timeStr && (
                      <span
                        className={`text-[11px] shrink-0 tabular-nums ${
                          isNavy
                            ? isUnread || isSelected
                              ? "font-semibold text-[#38BDF8]"
                              : "text-[#9FB4D1]"
                            : isUnread || isSelected
                              ? "font-semibold text-[#0E4DA4]"
                              : "text-[#4E617D]"
                        }`}
                      >
                        {timeStr}
                      </span>
                    )}
                  </div>

                  {/* Line 2: Department / Role metadata */}
                  {isStudent ? (
                    conv.partnerDepartment && (
                      <p
                        className={`truncate text-[12px] font-medium leading-[1.35] mt-0.5 ${
                          isNavy ? "text-[#C8D7EC]" : "text-[#4E617D]"
                        }`}
                      >
                        {conv.partnerDepartment}
                      </p>
                    )
                  ) : (
                    <p
                      className={`truncate text-[12px] font-medium leading-[1.35] mt-0.5 ${
                        isNavy ? "text-[#C8D7EC]" : "text-[#4E617D]"
                      }`}
                    >
                      Sinh viên
                    </p>
                  )}

                  {/* Line 3: Message Preview + Unread Pill */}
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p
                      className={`truncate text-[13px] leading-[1.45] ${
                        isNavy
                          ? isUnread
                            ? "font-semibold text-white"
                            : "text-[#C8D7EC]"
                          : isUnread
                            ? "font-semibold text-[#0B1A33]"
                            : isSelected
                              ? "font-medium text-[#1E3A63]"
                              : "text-[#4E617D]"
                      }`}
                    >
                      {conv.lastMessage || "Bắt đầu cuộc trò chuyện..."}
                    </p>
                    {isUnread && (
                      <span
                        aria-label={`${unreadCount} tin nhắn chưa đọc`}
                        className={`min-w-[18px] h-[18px] px-1.5 flex items-center justify-center rounded-[var(--radius-xs)] text-[10px] font-bold shrink-0 tabular-nums ${
                          isNavy
                            ? "bg-[#F8FBFF] text-[#08152B]"
                            : "bg-[#0E4DA4] text-white"
                        }`}
                      >
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
              <ConversationMenu conversation={conv} isNavy={isNavy} />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
