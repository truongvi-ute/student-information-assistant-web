import { useEffect, useRef, useState } from "react";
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
import { Bot, Check, ChevronDown, Search, Send, X } from "@/components/icons/hugeicons";

const MAX_NOTE_LENGTH = 500;

function matchesAdvisor(advisor: ChatContact, term: string, departmentId: string) {
  const matchesName = advisor.fullName.toLowerCase().includes(term.toLowerCase());
  const matchesDept = departmentId === "ALL" ||
    advisor.departmentId === departmentId || advisor.departmentName === departmentId;
  return matchesName && matchesDept;
}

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
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const advisorSearchRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState("");
  const noteTooLong = note.length > MAX_NOTE_LENGTH;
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

  useEffect(() => {
    if (!open || !advisorError || isLoading || isSubmitting || loadError) return;
    const search = advisorSearchRef.current;
    if (!search || document.activeElement?.tagName === "SELECT") return;
    search.focus({ preventScroll: true });
    search.scrollIntoView({ block: "center" });
  }, [open, advisorError, isLoading, isSubmitting, loadError]);

  useEffect(() => {
    if (noteTooLong) noteRef.current?.scrollIntoView({ block: "center" });
  }, [noteTooLong]);

  if (!open || !sourceAiMessage) return null;

  const filteredAdvisors = advisors.filter((advisor) => matchesAdvisor(advisor, searchTerm, selectedDepartmentId));

  const handleFilterChange = (term: string, departmentId: string) => {
    setSearchTerm(term);
    setSelectedDepartmentId(departmentId);
    if (selectedAdvisor && !matchesAdvisor(selectedAdvisor, term, departmentId)) {
      setSelectedAdvisor(null);
      setAdvisorError("Vui lòng chọn lại tư vấn viên.");
      setSubmitError(null);
    }
  };

  const trimmedNote = note.trim();
  const payloadKey = JSON.stringify([sourceAiMessage.id, selectedAdvisor?.accountId, trimmedNote]);
  const retryClientId = clientIdsByPayload[payloadKey];

  const handleSubmit = async () => {
    if (isSubmitting || isLoading || !sourceAiMessage.id) return;
    if (!selectedAdvisor) {
      setAdvisorError("Vui lòng chọn tư vấn viên.");
      return;
    }
    if (noteTooLong) return;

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
      const inactiveDepartment = err instanceof ApiClientError && err.status === 409 && err.message === "Advisor department is no longer active.";
      const unavailableAdvisor = err instanceof ApiClientError && (
        (err.status === 403 && err.message === "Advisor account is blocked") ||
        (err.status === 404 && err.message === "Advisor not found")
      );
      if (inactiveDepartment || unavailableAdvisor) {
        setSelectedAdvisor(null);
        setSelectedDepartmentId("ALL");
        setSearchTerm("");
        setIsLoading(true);
        setReloadNonce((n) => n + 1);
        setAdvisorError(inactiveDepartment
          ? "Phòng ban đã ngừng hoạt động. Vui lòng chọn tư vấn viên khác."
          : "Người nhận không còn khả dụng. Vui lòng chọn tư vấn viên khác.");
      } else {
        setSubmitError(formatForwardError(err));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chuyển tiếp hỏi đáp"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--modal-overlay)] p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="doc-modal-panel flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-card-flat)] bg-white [box-shadow:var(--shadow-floating)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 bg-white px-5 pt-5 pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink-950)]">
              Chuyển tiếp hỏi đáp
            </h3>
            <p className="mt-1 text-[13px] leading-5 text-[var(--ink-muted-hero)]">
              Gửi câu hỏi và trả lời AI tới tư vấn viên.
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
            className="h-10 w-10 shrink-0 rounded-[var(--radius-sm)] text-[var(--ink-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)]"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto space-y-4 px-5 pb-5">
          {/* Preview Q&A Pair */}
          <details className="group rounded-[var(--radius-sm)] bg-[var(--surface-subtle)]">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[13px] font-medium text-[var(--ink-950)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] [&::-webkit-details-marker]:hidden">
              <Bot className="h-4 w-4 shrink-0 text-[var(--cobalt-start)]" aria-hidden="true" />
              <span>Nội dung đính kèm</span>
              <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-[var(--ink-subtle)] group-open:rotate-180" aria-hidden="true" />
            </summary>

            <div className="px-3 pb-3">
              <p className="text-[13px] font-semibold text-[var(--ink-subtle)]">
                Câu hỏi
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[var(--ink-950)] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {sourceQuestionContent ??
                  "Câu hỏi gốc đã được liên kết và sẽ được đính kèm đầy đủ khi gửi."}
              </p>
            </div>

            <div className="mx-3 border-t border-[var(--border-card-flat)] pt-3 pb-3">
              <p className="text-[13px] font-semibold text-[var(--ink-subtle)]">
                Trả lời AI
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[var(--ink-950)] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {sourceAiMessage.content}
              </p>
            </div>
          </details>

          {/* Optional Note */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="forward-note-input"
                className="text-[13px] font-semibold text-[var(--ink-950)]"
              >
                Lời nhắn <span className="font-normal text-[var(--ink-subtle)]">(tùy chọn)</span>
              </label>
              <span className="text-[12px] text-[var(--ink-subtle)] tabular-nums">
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <Textarea
              ref={noteRef}
              id="forward-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={noteTooLong}
              aria-describedby={noteTooLong ? "forward-note-error" : undefined}
              rows={2}
              disabled={isSubmitting}
              placeholder="Bạn cần tư vấn thêm điều gì?"
              className="resize-none rounded-[var(--radius-sm)] border-[var(--border-input)] text-sm focus:border-[var(--cobalt-start)]"
            />
            {noteTooLong && (
              <p id="forward-note-error" role="alert" className="mt-1 text-xs text-[var(--status-error-fg)]">
                Lời nhắn không được vượt quá {MAX_NOTE_LENGTH} ký tự.
              </p>
            )}
          </div>

          {/* Advisor Picker */}
          <div className="space-y-2.5">
            <p className="text-[13px] font-semibold text-[var(--ink-950)]">
              Người nhận
            </p>
            {advisorError && (
              <p id="forward-advisor-error" role="alert" className="text-xs text-[var(--status-error-fg)]">
                {advisorError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]" />
                <Input
                  ref={advisorSearchRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleFilterChange(e.target.value, selectedDepartmentId)}
                  disabled={isSubmitting}
                  aria-label="Tìm tư vấn viên"
                  aria-describedby={advisorError ? "forward-advisor-error" : undefined}
                  placeholder="Tìm tư vấn viên"
                  className="h-10 rounded-[var(--radius-sm)] border-[var(--border-input)] bg-white pl-9 text-[13px]"
                />
              </div>
              {departments.length > 0 && (
                <select
                  value={selectedDepartmentId}
                  onChange={(e) => handleFilterChange(searchTerm, e.target.value)}
                  disabled={isSubmitting}
                  aria-label="Lọc theo phòng ban"
                  className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white px-3 text-[13px] text-[var(--ink-950)] focus:border-[var(--cobalt-start)] focus:outline-none"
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

            <div className="max-h-40 overflow-y-auto space-y-1 p-1">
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
                  Không tìm thấy tư vấn viên
                </p>
              ) : (
                filteredAdvisors.map((advisor) => {
                  const isSelected = selectedAdvisor?.accountId === advisor.accountId;
                  return (
                    <button
                      key={advisor.accountId}
                      type="button"
                      disabled={isSubmitting}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedAdvisor(advisor);
                        setAdvisorError(null);
                        setSubmitError(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] border p-2.5 text-left transition-colors duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                        isSelected
                          ? "border-[var(--cobalt-start)] bg-[#E7EFFB]/70"
                          : "border-transparent bg-white hover:border-[#DCE4F0] hover:bg-[var(--surface-subtle)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          name={advisor.fullName}
                          accountId={advisor.accountId}
                          seed={advisor.accountId}
                          role="ADVISOR"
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

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-card-flat)] bg-white px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            size="default"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-11 sm:h-9"
          >
            Hủy
          </Button>
          <Button
            type="button"
            size="default"
            onClick={() => void handleSubmit()}
            disabled={isLoading || !!loadError || isSubmitting || noteTooLong || !!advisorError}
            className="h-11 gap-1.5 sm:h-9"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSubmitting ? "Đang gửi..." : retryClientId ? "Thử lại" : "Chuyển tiếp"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
