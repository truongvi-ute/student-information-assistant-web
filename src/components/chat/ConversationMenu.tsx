import { useId, useRef, useState } from "react";
import { Loader2, MoreHorizontal, Trash2 } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { useConsultation } from "@/contexts/ConsultationContext";
import { ApiClientError } from "@/lib/api/api-error";
import { chatService } from "@/services/chat.service";
import type { ChatConversationItem } from "@/types/chat";

interface ConversationMenuProps {
  conversation: ChatConversationItem;
  isNavy: boolean;
}

export function ConversationMenu({ conversation, isNavy }: ConversationMenuProps) {
  const { clearedAtByPartner, handleConversationCleared } = useConsultation();
  const { partnerId, partnerName, conversationId } = conversation;
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const expectedClearedAt = useRef<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [error, setError] = useState("");

  const openDialog = () => {
    menu.current?.hidePopover();
    trigger.current?.focus();
    expectedClearedAt.current = clearedAtByPartner.get(partnerId) ?? conversation.clearedAt ?? null;
    setError("");
    dialog.current?.showModal();
  };

  const handleClear = async () => {
    if (isClearing) return;
    setIsClearing(true);
    try {
      const result = await chatService.clearConversation(conversationId, expectedClearedAt.current);
      dialog.current?.close();
      handleConversationCleared(result);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 403 || err.status === 404)) {
        setError("Hội thoại không tồn tại hoặc bạn không có quyền xóa.");
      } else if (err instanceof ApiClientError && err.status === 409) {
        setError("Hội thoại đã thay đổi. Hãy tải lại trang để kiểm tra.");
      } else {
        setError("Chưa thể xác nhận kết quả xóa. Vui lòng thử lại.");
      }
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div
      className="absolute right-1.5 top-1/2 -translate-y-1/2"
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Tùy chọn hội thoại với ${partnerName}`}
        popoverTarget={menuId}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (!menu.current) return;
          menu.current.style.left = `${Math.max(8, rect.right - 168)}px`;
          menu.current.style.top = `${rect.bottom + 60 > window.innerHeight ? rect.top - 54 : rect.bottom + 4}px`;
        }}
        className={`flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#0E4DA4] ${
          isNavy ? "text-[#C8D7EC] hover:bg-white/15" : "text-[#4E617D] hover:bg-[#D9E7FB] hover:text-[#0A3C82]"
        }`}
      >
        <MoreHorizontal className="size-5" aria-hidden="true" />
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        className="fixed inset-auto m-0 w-[168px] rounded-xl border border-[var(--border-card-flat)] bg-white p-1 shadow-lg"
      >
        <Button
          type="button"
          variant="ghost"
          onClick={openDialog}
          className="w-full justify-start gap-2 text-[13px] text-[#B91C1C] hover:bg-red-50 hover:text-[#991B1B]"
        >
          <Trash2 aria-hidden="true" />
          Xóa hội thoại
        </Button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={`${menuId}-title`}
        aria-describedby={`${menuId}-description`}
        onCancel={(event) => { if (isClearing) event.preventDefault(); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[var(--border-card-flat)] bg-white p-5 text-left shadow-xl backdrop:bg-[var(--modal-overlay)]"
      >
        <h2 id={`${menuId}-title`} className="text-base font-semibold text-[#0B1A33]">Xóa hội thoại?</h2>
        <p className="mt-1 truncate text-sm font-medium text-[#0E4DA4]">{partnerName}</p>
        <p id={`${menuId}-description`} className="mt-3 text-sm leading-relaxed text-[#4E617D]">
          Hội thoại sẽ được xóa ở phía bạn. Người còn lại vẫn giữ lịch sử. Tin nhắn mới sẽ xuất hiện trong hội thoại này.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={isClearing} onClick={() => dialog.current?.close()}>
            Hủy
          </Button>
          <Button type="button" variant="destructive" disabled={isClearing} onClick={handleClear}>
            {isClearing && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {isClearing ? "Đang xóa…" : error ? "Thử lại" : "Xóa hội thoại"}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
