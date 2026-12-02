import { MessageSquare } from "@/components/icons/hugeicons";

interface ChatEmptyStateProps {
  hasSelectedContact: boolean;
  contactName?: string;
  userRole?: "STUDENT" | "ADVISOR";
}

export function ChatEmptyState({
  hasSelectedContact,
  contactName,
  userRole = "STUDENT",
}: ChatEmptyStateProps) {
  const useAdvisorTeal = hasSelectedContact || userRole === "STUDENT";
  const iconToneClass = useAdvisorTeal
    ? "bg-[#E3F6F2] border-[#0D9488]/30 text-[#0B6B63]"
    : "bg-[#E7EFFB] border-[#B3CEF5] text-[#0E4DA4]";

  if (hasSelectedContact) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-full max-w-sm rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white px-6 py-7 flex flex-col items-center">
          <div className={`w-12 h-12 rounded-[var(--radius-sm)] border flex items-center justify-center mb-3.5 ${iconToneClass}`}>
            <MessageSquare className="w-5 h-5" />
          </div>
          <p className="font-display text-sm font-semibold text-[var(--ink-950)]">
            Chưa có tin nhắn nào với {contactName || "người này"}
          </p>
          <p className="text-xs text-[var(--ink-muted-hero)] mt-1.5 leading-relaxed">
            Gửi tin nhắn bên dưới để bắt đầu cuộc trò chuyện.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-sm rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white px-6 py-7 flex flex-col items-center">
        <div className={`w-12 h-12 rounded-[var(--radius-sm)] border flex items-center justify-center mb-3.5 ${iconToneClass}`}>
          <MessageSquare className="w-5 h-5" />
        </div>
        <p className="font-display text-sm font-semibold text-[var(--ink-950)]">
          Chưa chọn cuộc trò chuyện
        </p>
        <p className="text-xs text-[var(--ink-muted-hero)] mt-1.5 leading-relaxed">
          {userRole === "ADVISOR"
            ? "Vui lòng chọn một sinh viên từ danh sách bên trái để xem và trả lời tin nhắn."
            : "Vui lòng chọn một người từ danh sách bên trái hoặc nhấn “Cố vấn” để bắt đầu."}
        </p>
      </div>
    </div>
  );
}
