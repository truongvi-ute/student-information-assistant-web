import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Ban,
  Download,
  Edit2,
  Eye,
  Folder,
  FolderPlus,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "@/components/icons/hugeicons";
import { DOC_BTN_DRAWER_PRIMARY } from "@/components/documents/documentTableStyles";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { ApiClientError } from "@/lib/api/api-error";
import { documentService } from "@/services/document.service";
import type { DocumentItem, DocumentRagRequestResponse } from "@/types/document";
import {
  normalizeDocumentDescription,
  validateDocumentDescription,
} from "@/validations/document.validation";
import {
  DocumentRequestStatusBadge,
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateTimeVi,
  formatFileSizeCompact,
  getDocumentStatusDescription,
  isPdfDocument,
} from "@/components/documents/DocumentStatusBadges";
import { getFolderPath } from "@/components/documents/documentOrganization";
import { FolderAssignSheet } from "@/components/documents/DocumentFolderActions";
import { DocumentBottomSheet } from "@/components/documents/DocumentBottomSheet";
import { DocumentFileTypeIcon } from "@/components/documents/DocumentSelectionControls";

interface DocumentQuickInfoDrawerProps {
  open: boolean;
  role: "ADMIN" | "ADVISOR";
  document: DocumentItem | null;
  latestRequest?: DocumentRagRequestResponse | null;
  pendingRequest?: DocumentRagRequestResponse | null;
  isOwnedByCurrentAdvisor?: boolean;
  canOpenFullContent: boolean;
  canRetryRag?: boolean;
  isRetryingRag?: boolean;
  canEditDraft?: boolean;
  canSendAddRequest?: boolean;
  canResendAddRequest?: boolean;
  preferEditOverResend?: boolean;
  canDeleteDraft?: boolean;
  canRequestDiscontinuation?: boolean;
  onClose: () => void;
  onOpenFullContent: () => void;
  onOpenPendingReview?: () => void;
  onRetryRag?: () => void;
  onEditDraft?: () => void;
  onSendAddRequest?: () => void;
  onDeleteDraft?: () => void;
  onRequestDiscontinuation?: () => void;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    "a[href]",
    "button:not([disabled])",
    "textarea:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");

  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0
  );
}

export function DocumentQuickInfoDrawer(props: DocumentQuickInfoDrawerProps) {
  if (!props.open || !props.document || typeof document === "undefined") {
    return null;
  }

  return (
    <DocumentQuickInfoDrawerContent
      key={props.document.documentId}
      {...props}
      document={props.document}
    />
  );
}

function DocumentQuickInfoDrawerContent({
  role,
  document: doc,
  latestRequest,
  pendingRequest,
  isOwnedByCurrentAdvisor = false,
  canOpenFullContent,
  canRetryRag = false,
  isRetryingRag = false,
  canEditDraft = false,
  canSendAddRequest = false,
  canResendAddRequest = false,
  preferEditOverResend = false,
  canDeleteDraft = false,
  canRequestDiscontinuation = false,
  onClose,
  onOpenFullContent,
  onOpenPendingReview,
  onRetryRag,
  onEditDraft,
  onSendAddRequest,
  onDeleteDraft,
  onRequestDiscontinuation,
}: Omit<DocumentQuickInfoDrawerProps, "open" | "document"> & {
  document: DocumentItem;
}) {
  const { foldersByDocId, folderById, selectFolderScope } = useDocumentWorkspace();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const folderBtnRef = useRef<HTMLButtonElement>(null);
  const mobileMoreBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const [folderSheetOpen, setFolderSheetOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const isStatusLockedForAdvisor =
    role === "ADVISOR" &&
    doc.lifecycleStatus === "DRAFT" &&
    (doc.ragStatus === "PROCESSING" || doc.ragStatus === "FAILED");
  const canDownloadOriginal =
    doc.allowDownload &&
    doc.lifecycleStatus !== "ARCHIVED" &&
    !isStatusLockedForAdvisor;
  const needsDraftDescription = Boolean(validateDocumentDescription(doc.description));

  const docFolders = useMemo(
    () => foldersByDocId.get(doc.documentId) ?? [],
    [foldersByDocId, doc.documentId]
  );

  useEffect(() => {
    const winDoc = window.document;
    previousFocusRef.current = winDoc.activeElement as HTMLElement | null;
    const prevOverflow = winDoc.body.style.overflow;
    winDoc.body.style.overflow = "hidden";

    const raf = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(raf);
      winDoc.body.style.overflow = prevOverflow;
      downloadAbortRef.current?.abort();
      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === "function" && prevEl.isConnected) {
        prevEl.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (folderSheetOpen || mobileMoreOpen) return;
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && panelRef.current && !folderSheetOpen && !mobileMoreOpen) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = window.document.activeElement;
        if (event.shiftKey) {
          if (activeEl === first || !panelRef.current.contains(activeEl)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !panelRef.current.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [folderSheetOpen, mobileMoreOpen, onClose]);

  const handleDownload = async () => {
    if (!canDownloadOriginal || isDownloading) return;
    downloadAbortRef.current?.abort();
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setIsDownloading(true);
    setDownloadError(null);

    try {
      const { blob, filename } = await documentService.downloadDocument(
        doc.documentId,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename || doc.originalFilename || doc.title;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiClientError) {
        setDownloadError(err.message || "Không thể tải tệp gốc.");
      } else {
        setDownloadError("Không thể tải tệp gốc. Vui lòng thử lại.");
      }
    } finally {
      if (!controller.signal.aborted) setIsDownloading(false);
    }
  };

  const isPdf = isPdfDocument(doc.originalFilename, doc.mimeType);
  const statusDesc = getDocumentStatusDescription(
    doc.lifecycleStatus,
    doc.ragStatus
  );
  const cleanDescription = normalizeDocumentDescription(doc.description);

  const editLabel = needsDraftDescription ? "Bổ sung mô tả" : "Sửa bản nháp";
  const primaryMobileKey:
    | "review"
    | "retry-rag"
    | "edit-draft"
    | "send-add"
    | "open-content"
    | null =
    role === "ADMIN"
      ? pendingRequest && onOpenPendingReview
        ? "review"
        : canRetryRag && onRetryRag
          ? "retry-rag"
          : canOpenFullContent
            ? "open-content"
            : null
      : canEditDraft && onEditDraft && (needsDraftDescription || preferEditOverResend)
        ? "edit-draft"
        : (canSendAddRequest || canResendAddRequest) && onSendAddRequest
          ? "send-add"
          : canEditDraft && onEditDraft
            ? "edit-draft"
            : canOpenFullContent
              ? "open-content"
              : null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/20 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-info-drawer-title"
    >
      <div
        ref={panelRef}
        onClick={(event) => event.stopPropagation()}
        className="flex h-dvh w-full flex-col border-l border-[#E2E8F0] bg-white text-[#0F172A] shadow-xl sm:w-[420px]"
      >
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <DocumentFileTypeIcon
                filename={doc.originalFilename}
                mimeType={doc.mimeType}
              />
              <DocumentUnifiedStatusBadge
                lifecycleStatus={doc.lifecycleStatus}
                ragStatus={doc.ragStatus}
              />
            </div>
            <h3
              id="quick-info-drawer-title"
              className="font-display text-[17px] font-semibold leading-snug text-[#0F172A] [overflow-wrap:anywhere]"
            >
              {doc.title}
            </h3>
            <p className="text-[12.5px] leading-relaxed text-[#64748B]">
              {statusDesc}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng thông tin nhanh"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {downloadError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] text-[#B91C1C]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* Yêu cầu của tôi / Yêu cầu gần nhất (tách biệt với trạng thái tài liệu) */}
          {(pendingRequest || latestRequest) && (
            <div className="mb-4 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#64748B]">
                  {pendingRequest
                    ? "Yêu cầu đang chờ duyệt"
                    : role === "ADVISOR"
                      ? "Yêu cầu của tôi"
                      : "Yêu cầu gần nhất"}
                </span>
                <div className="flex items-center gap-1.5">
                  <DocumentRequestTypeBadge
                    type={(pendingRequest ?? latestRequest)!.requestType}
                  />
                  <DocumentRequestStatusBadge
                    status={(pendingRequest ?? latestRequest)!.status}
                  />
                </div>
              </div>

              {(() => {
                const req = (pendingRequest ?? latestRequest)!;
                return (
                  <div className="mt-2 space-y-1 text-[12.5px] text-[#475569]">
                    <p>
                      Gửi lúc{" "}
                      <span className="font-medium text-[#0F172A] tabular-nums">
                        {formatDateTimeVi(req.createdAt)}
                      </span>
                      {req.requestedByName ? ` · ${req.requestedByName}` : ""}
                    </p>
                    {req.reviewedAt && (
                      <p>
                        Xử lý lúc{" "}
                        <span className="font-medium text-[#0F172A] tabular-nums">
                          {formatDateTimeVi(req.reviewedAt)}
                        </span>
                        {req.reviewedByName ? ` · ${req.reviewedByName}` : ""}
                      </p>
                    )}
                    {req.status === "REJECTED" && req.rejectionReason && (
                      <div className="mt-2 space-y-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] text-[#991B1B]">
                        <p>
                          <span className="font-semibold">Lý do từ chối: </span>
                          <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                            {req.rejectionReason}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <dl className="divide-y divide-[#F1F5F9] text-[13.5px]">
            <div className="py-3 first:pt-0">
              <dt className="text-[12px] font-medium text-[#64748B]">Mô tả nội dung</dt>
              <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-[#0F172A] [overflow-wrap:anywhere]">
                {cleanDescription || "Chưa có mô tả."}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[12px] font-medium text-[#64748B]">Tệp đính kèm</dt>
              <dd className="mt-1 space-y-0.5">
                <p className="font-mono text-[12.5px] text-[#0F172A] break-all">
                  {doc.originalFilename}
                </p>
                <p className="text-[12.5px] text-[#64748B] tabular-nums">
                  {isPdf ? "PDF" : "Word (.docx)"} · {formatFileSizeCompact(doc.sizeBytes)}
                </p>
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[12px] font-medium text-[#64748B]">Quyền tải tệp gốc</dt>
              <dd className="mt-1">
                <p className="font-medium text-[#0F172A]">
                  {doc.allowDownload
                    ? "Cho phép sinh viên tải tệp gốc"
                    : "Hạn chế tải tệp gốc"}
                </p>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  Quyền tải tệp gốc độc lập với quyền dùng làm nguồn cho Chatbot AI.
                </p>
              </dd>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3">
              <div>
                <dt className="text-[12px] font-medium text-[#64748B]">Người tải</dt>
                <dd className="mt-1 font-medium text-[#0F172A] [overflow-wrap:anywhere]">
                  {isOwnedByCurrentAdvisor
                    ? doc.uploadedByName
                      ? `${doc.uploadedByName} (Tôi)`
                      : "Tôi tải lên"
                    : doc.uploadedByName || "—"}
                  {doc.uploadedByEmail && (
                    <span className="block text-[12px] font-normal text-[#64748B] break-all">
                      {doc.uploadedByEmail}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] font-medium text-[#64748B]">Ngày tạo</dt>
                <dd className="mt-1 font-medium text-[#0F172A] tabular-nums">
                  {formatDateTimeVi(doc.createdAt)}
                </dd>
                {doc.archivedAt && (
                  <p className="mt-0.5 text-[11.5px] text-[#64748B] tabular-nums">
                    Lưu trữ: {formatDateTimeVi(doc.archivedAt)}
                  </p>
                )}
              </div>
            </div>

            <div className="py-3">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[12px] font-medium text-[#64748B]">Thư mục chung</dt>
                <button
                  ref={folderBtnRef}
                  type="button"
                  onClick={() => setFolderSheetOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[12px] font-medium text-[var(--ink-950)] hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xếp thư mục</span>
                </button>
              </div>
              <dd className="mt-1.5">
                {docFolders.length === 0 ? (
                  <span className="text-[12.5px] text-[#64748B]">Chưa xếp thư mục</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {docFolders.map((folder) => {
                      const pathLabel = getFolderPath(folder.id, folderById)
                        .map((item) => item.name)
                        .join(" / ");
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => {
                            selectFolderScope(folder.id);
                            onClose();
                          }}
                          title={`Lọc theo ${pathLabel}`}
                          className="inline-flex max-w-full items-center gap-1 rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[12px] font-medium text-[#0F172A] hover:border-[#0E4DA4]/50 hover:text-[#0E4DA4] cursor-pointer"
                        >
                          <Folder className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                          <span className="truncate">{pathLabel || folder.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* Footer actions */}
        {/* Footer gọn cho Mobile: 1 nút chính theo ngữ cảnh + menu overflow ⋯ */}
        <footer className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden">
          <div className="flex items-center gap-2">
            {primaryMobileKey === "review" && onOpenPendingReview ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPendingReview();
                }}
                className={DOC_BTN_DRAWER_PRIMARY}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xem xét yêu cầu</span>
              </button>
            ) : primaryMobileKey === "retry-rag" && onRetryRag ? (
              <button
                type="button"
                disabled={isRetryingRag}
                onClick={() => {
                  onClose();
                  onRetryRag();
                }}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-white px-3.5 text-[13.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xử lý lại</span>
              </button>
            ) : primaryMobileKey === "edit-draft" && onEditDraft ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditDraft();
                }}
                className={DOC_BTN_DRAWER_PRIMARY}
              >
                <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{editLabel}</span>
              </button>
            ) : primaryMobileKey === "send-add" && onSendAddRequest ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSendAddRequest();
                }}
                className={DOC_BTN_DRAWER_PRIMARY}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{canResendAddRequest ? "Gửi lại yêu cầu" : "Gửi duyệt"}</span>
              </button>
            ) : primaryMobileKey === "open-content" ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullContent();
                }}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3.5 text-[13.5px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xem nội dung</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white px-3.5 text-[13.5px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Đóng
              </button>
            )}

            <button
              ref={mobileMoreBtnRef}
              type="button"
              aria-label="Thao tác khác"
              aria-expanded={mobileMoreOpen}
              aria-haspopup="dialog"
              onClick={() => setMobileMoreOpen(true)}
              className="inline-flex min-h-[42px] w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <MoreHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </footer>

        <DocumentBottomSheet
          open={mobileMoreOpen}
          anchorRef={mobileMoreBtnRef}
          onClose={() => setMobileMoreOpen(false)}
          title="Thao tác tài liệu"
          ariaLabel={`Thao tác cho ${doc.title}`}
        >
          <div className="p-1.5 text-[13.5px]">
            {canOpenFullContent && primaryMobileKey !== "open-content" && (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  onClose();
                  onOpenFullContent();
                }}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Eye className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                <span>Xem nội dung</span>
              </button>
            )}

            {canDownloadOriginal && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => {
                  setMobileMoreOpen(false);
                  void handleDownload();
                }}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 cursor-pointer"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                )}
                <span>{isDownloading ? "Đang tải tệp…" : "Tải tệp gốc"}</span>
              </button>
            )}

            {role === "ADVISOR" &&
              canEditDraft &&
              onEditDraft &&
              primaryMobileKey !== "edit-draft" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    onClose();
                    onEditDraft();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <Edit2 className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                  <span>{editLabel}</span>
                </button>
              )}

            {role === "ADVISOR" &&
              (canSendAddRequest || canResendAddRequest) &&
              onSendAddRequest &&
              primaryMobileKey !== "send-add" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    onClose();
                    onSendAddRequest();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[var(--ink-950)] hover:bg-slate-100 cursor-pointer"
                >
                  <Send className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                  <span>{canResendAddRequest ? "Gửi lại yêu cầu" : "Gửi duyệt"}</span>
                </button>
              )}

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setFolderSheetOpen(true);
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <FolderPlus className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
              <span>Xếp vào thư mục</span>
            </button>

            {role === "ADVISOR" && canDeleteDraft && onDeleteDraft && (
              <>
                <div className="my-1.5 border-t border-[#E2E8F0]" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    onClose();
                    onDeleteDraft();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Xóa bản nháp</span>
                </button>
              </>
            )}

            {role === "ADVISOR" &&
              canRequestDiscontinuation &&
              onRequestDiscontinuation && (
                <>
                  <div className="my-1.5 border-t border-[#E2E8F0]" />
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      onClose();
                      onRequestDiscontinuation();
                    }}
                    className="flex min-h-[42px] w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Đề nghị ngừng sử dụng</span>
                  </button>
                </>
              )}
          </div>
        </DocumentBottomSheet>

        {/* Footer Desktop giữ nguyên đầy đủ */}
        <footer className="hidden shrink-0 space-y-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 sm:block">
          <div className="flex flex-wrap items-center gap-2">
            {role === "ADMIN" && pendingRequest && onOpenPendingReview && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPendingReview();
                }}
                className={DOC_BTN_DRAWER_PRIMARY}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xem xét yêu cầu</span>
              </button>
            )}

            {role === "ADMIN" && canRetryRag && onRetryRag && (
              <button
                type="button"
                disabled={isRetryingRag}
                onClick={() => {
                  onClose();
                  onRetryRag();
                }}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#FECACA] bg-white px-3.5 text-[13px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xử lý lại</span>
              </button>
            )}

            {role === "ADVISOR" &&
              canEditDraft &&
              onEditDraft &&
              (needsDraftDescription || preferEditOverResend) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditDraft();
                  }}
                  className={DOC_BTN_DRAWER_PRIMARY}
                >
                  <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{editLabel}</span>
                </button>
              )}

            {role === "ADVISOR" && (canSendAddRequest || canResendAddRequest) && onSendAddRequest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSendAddRequest();
                }}
                className={
                  canEditDraft && (needsDraftDescription || preferEditOverResend)
                    ? "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[var(--ink-950)] hover:bg-slate-100 cursor-pointer"
                    : DOC_BTN_DRAWER_PRIMARY
                }
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{canResendAddRequest ? "Gửi lại yêu cầu" : "Gửi duyệt"}</span>
              </button>
            )}

            {role === "ADVISOR" &&
              canEditDraft &&
              onEditDraft &&
              !needsDraftDescription &&
              !preferEditOverResend && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditDraft();
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  <span>Sửa bản nháp</span>
                </button>
              )}

            {canOpenFullContent && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullContent();
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <span>Xem nội dung</span>
              </button>
            )}

            {canDownloadOriginal && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void handleDownload()}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 cursor-pointer"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                )}
                <span>Tải tệp gốc</span>
              </button>
            )}
          </div>

          {role === "ADVISOR" && (canDeleteDraft || canRequestDiscontinuation) && (
            <div className="flex justify-end pt-0.5">
              {canDeleteDraft && onDeleteDraft && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeleteDraft();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xóa bản nháp</span>
                </button>
              )}
              {canRequestDiscontinuation && onRequestDiscontinuation && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDiscontinuation();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <span>Đề nghị ngừng sử dụng</span>
                </button>
              )}
            </div>
          )}
        </footer>

        <FolderAssignSheet
          doc={doc}
          open={folderSheetOpen}
          anchorRef={folderBtnRef}
          onClose={() => setFolderSheetOpen(false)}
        />
      </div>
    </div>,
    window.document.body
  );
}
