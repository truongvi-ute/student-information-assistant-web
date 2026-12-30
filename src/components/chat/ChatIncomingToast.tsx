import { MessageSquare, X } from "@/components/icons/hugeicons";
import { UserAvatar } from "@/components/shared/UserAvatar";

export interface IncomingChatToastData {
  messageId: string;
  createdAt: string;
  partnerId: string;
  senderName: string;
  senderRole: "ADVISOR" | "STUDENT";
  message: string;
}

interface ChatIncomingToastProps {
  toast: IncomingChatToastData;
  onOpen: (toast: IncomingChatToastData) => void;
  onDismiss: () => void;
}

export function ChatIncomingToast({
  toast,
  onOpen,
  onDismiss,
}: ChatIncomingToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white p-3.5 [box-shadow:var(--shadow-floating)]"
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onOpen(toast)}
          className="group flex flex-1 min-w-0 items-start gap-3 text-left cursor-pointer"
        >
          <UserAvatar
            name={toast.senderName}
            accountId={toast.partnerId}
            seed={toast.partnerId}
            role={toast.senderRole}
            size="md"
            className="mt-0.5"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#0E4DA4]">
              <MessageSquare className="h-3 w-3 shrink-0" />
              <span>
                {toast.senderRole === "ADVISOR"
                  ? "Tin nhắn mới • Tư vấn viên"
                  : "Tin nhắn mới • Sinh viên"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-semibold text-[#0B1A33] transition-colors group-hover:text-[#0E4DA4]">
              {toast.senderName}
            </p>
            <p className="mt-0.5 line-clamp-2 break-words text-xs text-[#475569]">
              {toast.message}
            </p>
          </div>
        </button>

        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
