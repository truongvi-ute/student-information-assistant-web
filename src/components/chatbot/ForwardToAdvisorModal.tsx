import { useEffect, useState } from "react";
import { ApiClientError } from "@/lib/api/api-error";
import { chatService } from "@/services/chat.service";
import type { ChatContact, ChatDepartment } from "@/types/chat";
import type { ChatbotMessage } from "@/types/chatbot";
import { generateClientMessageId } from "@/utils/client-message-id";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot, Check, Search, Send, X } from "@/components/icons/hugeicons";

const MAX_NOTE_LENGTH = 500;

function formatForwardError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.status === 0) {
      return "Mất kết nối máy chủ. Vui lòng thử lại sau.";
    }
    if (err.status === 409) {
      return "Không thể gửi lại yêu cầu này. Câu hỏi nguồn có thể không còn khả dụng hoặc bản gửi trước đã bị xóa hay thu hồi. Vui lòng đóng và mở lại hộp thoại để kiểm tra.";
    }
    if (err.status === 404) {
      return "Không tìm thấy câu trả lời AI hoặc cố vấn đã chọn.";
    }
    if (err.status === 403) {
      return "Bạn hoặc cố vấn hiện không khả dụng để chuyển tiếp tin nhắn.";
    }
    if (err.status === 400) {
      return "Dữ liệu chuyển tiếp không hợp lệ. Vui lòng kiểm tra ghi chú và cố vấn.";
    }
  }
  return "Không thể chuyển tiếp câu trả lời AI. Vui lòng thử lại.";
}

interface ForwardToAdvisorModalProps {
  open: boolean;
  onClose: () => void;
  sourceAiMessage: ChatbotMessage | null;
  sourceQuestionContent: string | null;
  onSuccess: (advisor: ChatContact) => void;
}

export function ForwardToAdvisorModal({
  open,
  onClose,
  sourceAiMessage,
  sourceQuestionContent,
  onSuccess,
}: ForwardToAdvisorModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("ALL");
  const [advisors, setAdvisors] = useState<ChatContact[]>([]);
  const [departments, setDepartments] = useState<ChatDepartment[]>([]);
  const [selectedAdvisor, setSelectedAdvisor] = useState<ChatContact | null>(null);
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [clientIdsByPayload, setClientIdsByPayload] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    Promise.all([chatService.getContacts(), chatService.getDepartments()])
      .then(([contactList, departmentList]) => {
        if (cancelled) return;
        setAdvisors(contactList.filter((c) => c.role === "ADVISOR"));
        setDepartments(departmentList);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Không tải được danh sách cố vấn");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, reloadNonce]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose, open]);

  if (!open || !sourceAiMessage) return null;

  const filteredAdvisors = advisors.filter((adv) => {
    const matchesName = adv.fullName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept =
      selectedDepartmentId === "ALL" ||
      adv.departmentId === selectedDepartmentId ||
      adv.departmentName === selectedDepartmentId;
    return matchesName && matchesDept;
  });

  const trimmedNote = note.trim();
  const payloadKey = JSON.stringify([sourceAiMessage.id, selectedAdvisor?.accountId, trimmedNote]);
  const retryClientId = clientIdsByPayload[payloadKey];

  const handleSubmit = async () => {
    if (!selectedAdvisor || !sourceAiMessage.id || isSubmitting) return;

    const clientMessageId = retryClientId ?? generateClientMessageId();

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await chatService.forwardAiMessage({
        advisorId: selectedAdvisor.accountId,
        sourceAiMessageId: sourceAiMessage.id,
        note: trimmedNote || undefined,
        clientMessageId,
      });
      setClientIdsByPayload((previous) => {
        const next = { ...previous };
        delete next[payloadKey];
        return next;
      });
      onSuccess(selectedAdvisor);
    } catch (err: unknown) {
      setClientIdsByPayload((previous) => ({ ...previous, [payloadKey]: clientMessageId }));
      setSubmitError(formatForwardError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chuyển tiếp tới cố vấn học tập"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--modal-overlay)] p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="doc-modal-panel flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-card-flat)] border-t-2 border-t-[var(--navy-950)] bg-white [box-shadow:var(--shadow-floating)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-card-flat)] bg-white px-5 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink-950)]">
              Chuyển tiếp tới cố vấn học tập
            </h3>
            <p className="mt-0.5 text-xs text-[var(--ink-muted-hero)]">
              Gửi kèm cặp câu hỏi và câu trả lời của Trợ lý AI để được tư vấn trực tiếp
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              if (!isSubmitting) onClose();
            }}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="h-8 w-8 rounded-[var(--radius-sm)] text-[var(--ink-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)]"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-5">
          {/* Preview Q&A Pair */}
          <div className="rounded-[var(--radius-sm)] border border-[#DCE4F0] bg-[#F8FAFD] p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#0E4DA4]">
              <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Nội dung sẽ chuyển tiếp</span>
            </div>

            <div className="rounded-[var(--radius-xs)] bg-white px-3 py-2 border border-[#E2E8F0]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-subtle)]">
                Câu hỏi của bạn
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[var(--ink-950)] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {sourceQuestionContent ??
                  "Câu hỏi gốc đã được liên kết và sẽ được đính kèm đầy đủ khi gửi."}
              </p>
            </div>

            <div className="rounded-[var(--radius-xs)] bg-white px-3 py-2 border border-[#E2E8F0]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-subtle)]">
                Trả lời từ Trợ lý AI
              </p>
              <p className="mt-0.5 max-h-28 overflow-y-auto text-[13px] leading-[1.45] text-[var(--ink-950)] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {sourceAiMessage.content}
              </p>
            </div>
          </div>

          {/* Optional Note */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="forward-note-input"
                className="text-[13px] font-semibold text-[var(--ink-950)]"
              >
                Ghi chú gửi cố vấn (không bắt buộc)
              </label>
              <span className="text-[12px] text-[var(--ink-subtle)] tabular-nums">
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <Textarea
              id="forward-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE_LENGTH))}
              maxLength={MAX_NOTE_LENGTH}
              rows={2}
              disabled={isSubmitting}
              placeholder="Ví dụ: Em nhờ thầy/cô xác nhận giúp trường hợp học phần này..."
              className="resize-none rounded-[var(--radius-sm)] border-[var(--border-input)] text-[13.5px] focus:border-[var(--cobalt-start)]"
            />
          </div>

          {/* Advisor Picker */}
          <div className="space-y-2.5">
            <p className="text-[13px] font-semibold text-[var(--ink-950)]">
              Chọn cố vấn nhận
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]" />
                <Input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Tìm theo tên cố vấn..."
                  className="h-9 rounded-[var(--radius-sm)] border-[var(--border-input)] bg-white pl-9 text-[13px]"
                />
              </div>
              {departments.length > 0 && (
                <select
                  value={selectedDepartmentId}
                  onChange={(e) => setSelectedDepartmentId(e.target.value)}
                  disabled={isSubmitting}
                  aria-label="Lọc theo phòng ban"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white px-3 text-[13px] text-[var(--ink-950)] focus:border-[var(--cobalt-start)] focus:outline-none"
                >
                  <option value="ALL">Tất cả phòng ban</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] p-2">
              {isLoading ? (
                <div className="space-y-2 p-1">
                  <Skeleton className="h-12 w-full bg-[#F1F5F9]" />
                  <Skeleton className="h-12 w-full bg-[#F1F5F9]" />
                </div>
              ) : loadError ? (
                <div className="py-5 text-center space-y-2">
                  <p className="text-xs text-[var(--status-error-fg)]">{loadError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLoadError(null);
                      setIsLoading(true);
                      setReloadNonce((n) => n + 1);
                    }}
                    className="h-8 text-xs"
                  >
                    Thử lại
                  </Button>
                </div>
              ) : filteredAdvisors.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--ink-subtle)]">
                  Không tìm thấy cố vấn phù hợp
                </p>
              ) : (
                filteredAdvisors.map((advisor) => {
                  const isSelected = selectedAdvisor?.accountId === advisor.accountId;
                  return (
                    <button
                      key={advisor.accountId}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setSelectedAdvisor(advisor);
                        setSubmitError(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] border p-2.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "border-[var(--cobalt-start)] bg-[#E7EFFB]/70"
                          : "border-transparent bg-white hover:border-[#DCE4F0] hover:bg-[var(--surface-subtle)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          name={advisor.fullName}
                          seed={advisor.accountId}
                          role="ADVISOR"
                          avatarUrl={advisor.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[var(--ink-950)]">
                            {advisor.fullName}
                          </p>
                          {advisor.departmentName && (
                            <p className="truncate text-[12px] text-[var(--ink-muted-hero)]">
                              {advisor.departmentName}
                            </p>
                          )}
                        </div>
                      </div>

                      {isSelected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--cobalt-start)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12.5px] text-[#B91C1C]"
            >
              {submitError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-card-flat)] bg-white px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Hủy
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={!selectedAdvisor || isSubmitting}
            className="gap-1.5"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSubmitting ? "Đang gửi..." : retryClientId ? "Thử lại" : "Gửi chuyển tiếp"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
