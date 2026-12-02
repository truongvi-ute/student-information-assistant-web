import { useState, useEffect } from "react";
import { chatService } from "@/services/chat.service";
import type { ChatContact, ChatDepartment } from "@/types/chat";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, X, UserCheck } from "@/components/icons/hugeicons";

interface AdvisorContactDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectAdvisor: (advisor: ChatContact) => void;
  existingAdvisorIds?: string[];
}

export function AdvisorContactDialog({
  open,
  onClose,
  onSelectAdvisor,
  existingAdvisorIds = [],
}: AdvisorContactDialogProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("ALL");
  const [advisors, setAdvisors] = useState<ChatContact[]>([]);
  const [departments, setDepartments] = useState<ChatDepartment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    Promise.all([chatService.getContacts(), chatService.getDepartments()])
      .then(([contactList, departmentList]) => {
        if (cancelled) return;
        const advisorList = contactList.filter((c) => c.role === "ADVISOR");
        setAdvisors(advisorList);
        setDepartments(departmentList);
        setError(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Không tải được danh sách cố vấn");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, reloadNonce]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const filteredAdvisors = advisors.filter((adv) => {
    const matchesName = adv.fullName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept =
      selectedDepartmentId === "ALL" ||
      adv.departmentId === selectedDepartmentId ||
      adv.departmentName === selectedDepartmentId;
    return matchesName && matchesDept;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Liên hệ cố vấn học tập"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[var(--modal-overlay)] backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="doc-modal-panel bg-white border border-[var(--border-card-flat)] border-t-2 border-t-[var(--navy-950)] rounded-[var(--radius-md)] [box-shadow:var(--shadow-floating)] max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-[var(--border-card-flat)] flex items-center justify-between bg-white">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink-950)]">
              Liên hệ cố vấn học tập
            </h3>
            <p className="text-xs text-[var(--ink-muted-hero)] mt-0.5">
              Chọn cố vấn để bắt đầu trao đổi hoặc tiếp tục hội thoại
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Đóng"
            className="h-8 w-8 rounded-[var(--radius-sm)] text-[var(--ink-subtle)] hover:text-[var(--ink-950)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-3.5 border-b border-[var(--border-card-flat)] space-y-2.5 bg-[var(--surface-subtle)]">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên cố vấn..."
              className="pl-9 h-10 rounded-[var(--radius-sm)] text-[13px] border-[var(--border-input)] bg-white text-[var(--ink-950)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--cobalt-start)]"
            />
          </div>

          {departments.length > 0 && (
            <select
              value={selectedDepartmentId}
              onChange={(e) => setSelectedDepartmentId(e.target.value)}
              className="w-full h-10 bg-white border border-[var(--border-input)] rounded-[var(--radius-sm)] px-3 text-[13px] text-[var(--ink-950)] focus:outline-none focus:border-[var(--cobalt-start)] focus:shadow-[inset_0_0_0_1px_var(--cobalt-start)]"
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

        <div className="flex-1 overflow-y-auto p-3.5 space-y-2 min-h-[220px] bg-white">
          {isLoading ? (
            <div className="space-y-2 py-2">
              <Skeleton className="h-14 w-full bg-[#F1F5F9]" />
              <Skeleton className="h-14 w-full bg-[#F1F5F9]" />
              <Skeleton className="h-14 w-full bg-[#F1F5F9]" />
            </div>
          ) : error ? (
            <div className="text-center py-8 space-y-2.5">
              <p className="text-xs text-[var(--status-error-fg)]">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null);
                  setIsLoading(true);
                  setReloadNonce((n) => n + 1);
                }}
                className="h-8 rounded-[var(--radius-sm)] text-xs border-[var(--border-card-flat)] text-[var(--ink-950)] hover:bg-[var(--surface-subtle)]"
              >
                Thử lại
              </Button>
            </div>
          ) : filteredAdvisors.length === 0 ? (
            <div className="text-center py-10 text-xs text-[var(--ink-subtle)]">
              Không tìm thấy cố vấn phù hợp
            </div>
          ) : (
            filteredAdvisors.map((advisor) => {
              const hasExisting = existingAdvisorIds.includes(advisor.accountId);

              return (
                <button
                  key={advisor.accountId}
                  type="button"
                  onClick={() => {
                    onSelectAdvisor(advisor);
                    onClose();
                  }}
                  className="w-full text-left p-3 rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white hover:bg-[var(--surface-subtle)] hover:border-[var(--cobalt-start)]/50 transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={advisor.fullName}
                      seed={advisor.accountId}
                      role="ADVISOR"
                      avatarUrl={advisor.avatarUrl}
                      size="lg"
                    />

                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--ink-950)] group-hover:text-[var(--cobalt-start)] truncate">
                        {advisor.fullName}
                      </p>
                      {advisor.departmentName && (
                        <p className="text-[12px] text-[var(--ink-muted-hero)] truncate mt-0.5">
                          {advisor.departmentName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasExisting && (
                      <span className="text-[11px] text-[var(--status-active-fg)] bg-[var(--status-active-bg)] px-2 py-0.5 rounded-[var(--radius-xs)] flex items-center gap-1 font-medium">
                        <UserCheck className="w-3 h-3" />
                        Đã có chat
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-xs)] bg-[var(--advisor-teal-bg)] text-[var(--advisor-teal-text)] border border-[var(--advisor-teal-ring)]/35 font-semibold">
                      Cố vấn
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
