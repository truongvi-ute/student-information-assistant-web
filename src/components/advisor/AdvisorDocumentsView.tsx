import { useRouter } from "next/router";
import { DocumentOrganizationControls } from "@/components/documents/DocumentOrganizationControls";
import {
  DocumentFolderAssignButton,
  DocumentFolderBadges,
  DocumentSelectAllCheckbox,
  DocumentSelection,
} from "@/components/documents/DocumentFolderActions";
import { DocumentBulkActionBar } from "@/components/documents/DocumentBulkActionBar";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { Fragment, useState, useMemo, useEffect, useCallback, useRef, useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Upload,
  ShieldAlert,
  CheckCircle2,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  Lock,
  MoreHorizontal,
} from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { DocumentUploadModal } from "@/components/documents/DocumentUploadModal";
import { DocumentUpdateRequestModal } from "@/components/documents/DocumentUpdateRequestModal";
import { DocumentDeleteRequestModal } from "@/components/documents/DocumentDeleteRequestModal";
import { DocumentReviewModal } from "@/components/documents/DocumentReviewModal";
import {
  DocumentPipelineBar,
  matchesDocumentStageFilter,
  type DocumentStageFilter,
} from "@/components/documents/DocumentPipelineBar";
import {
  DocumentFormatBadge,
  DocumentRequestStatusBadge,
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateTimeVi,
  formatDateVi,
  isTitleDuplicateOfFilename,
  summarizeDocumentRequests,
} from "@/components/documents/DocumentStatusBadges";
import { documentService } from "@/services/document.service";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  CreateDocumentUpdateRequestPayload,
  DocumentItem,
  DocumentRagRequestResponse,
  DocumentUploadResponse,
} from "@/types/document";
import {
  formatFileSize,
  normalizeOptionalDescription,
  validateDocumentDescription,
} from "@/validations/document.validation";
import {
  DOC_BTN_HEADER_PRIMARY,
  DOC_BTN_HEADER_SECONDARY,
  DOC_BTN_MOBILE_MODIFIER,
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_BTN_ROW_NEUTRAL,
  DOC_CARD_SURFACE,
  DOC_EMPTY_STATE_CARD,
  DOC_ERROR_STATE_CARD,
  DOC_MOBILE_CARD,
  DOC_MODAL_BODY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
  DOC_TABLE_BODY,
  DOC_TABLE_CELL,
  DOC_TABLE_HEAD,
  DOC_TABLE_HEAD_CELL,
  DOC_TABLE_ROW,
} from "@/components/documents/documentTableStyles";

const REQUEST_TYPE_SHORT_LABELS: Record<DocumentRagRequestResponse["requestType"], string> = {
  ADD: "Thêm mới",
  UPDATE: "Cập nhật",
  DELETE: "Ngừng dùng",
};

const REQUEST_TYPE_LABELS = {
  ADD: "Thêm mới",
  UPDATE: "Cập nhật",
  DELETE: "Đề nghị ngừng sử dụng",
};

function isActiveReadyDocument(doc: DocumentItem) {
  return doc.lifecycleStatus === "ACTIVE" && doc.ragStatus === "READY";
}

function DraftActionsMenu({
  title,
  secondaryLabel,
  onSecondaryAction,
  onDelete,
}: {
  title: string;
  secondaryLabel: string;
  onSecondaryAction?: () => void;
  onDelete: () => void;
}) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);
  const lastItemRef = useRef<HTMLButtonElement>(null);
  const itemClass =
    "block min-h-10 w-full cursor-pointer px-3 py-2 text-left text-[13px] focus-visible:bg-[var(--surface-subtle)] focus-visible:outline-none hover:bg-[var(--surface-subtle)]";

  function selectAction(action: () => void) {
    menuRef.current?.hidePopover();
    triggerRef.current?.focus();
    action();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={menuId}
        aria-label={`Thao tác khác cho ${title}`}
        aria-haspopup="menu"
        className={`${DOC_BTN_ROW_NEUTRAL} w-10 min-h-10 px-0 @4xl:w-8 @4xl:min-h-8`}
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>
      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={`Thao tác bản nháp ${title}`}
        onToggle={(event) => {
          if (event.newState === "open") (firstItemRef.current ?? lastItemRef.current)?.focus();
        }}
        onKeyDown={(event) => {
          switch (event.key) {
            case "ArrowDown":
            case "ArrowUp":
              event.preventDefault();
              (event.target === firstItemRef.current ? lastItemRef : firstItemRef).current?.focus();
              break;
            case "Home":
            case "End":
              event.preventDefault();
              (event.key === "Home" ? firstItemRef : lastItemRef).current?.focus();
              break;
            case "Tab":
              menuRef.current?.hidePopover();
              triggerRef.current?.focus();
              break;
          }
        }}
        className="fixed inset-auto m-0 mt-1.5 w-max max-w-[calc(100vw-1rem)] rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white p-1 text-[var(--ink-950)] [box-shadow:var(--shadow-floating)] [position-area:bottom_span-left] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        {onSecondaryAction && (
          <>
            <button
              ref={firstItemRef}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={`${itemClass} rounded-[var(--radius-xs)]`}
              onClick={() => selectAction(onSecondaryAction)}
            >
              {secondaryLabel}
            </button>
            <div role="separator" className="my-1 border-t border-[var(--border-row)]" />
          </>
        )}
        <button
          ref={lastItemRef}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={`${itemClass} rounded-[var(--radius-xs)] text-[var(--status-error-fg)]`}
          onClick={() => selectAction(onDelete)}
        >
          Xóa bản nháp
        </button>
      </div>
    </>
  );
}

type AdvisorDocTab = "DOCUMENTS" | "REQUESTS";

interface ConfirmAddState {
  doc: DocumentItem;
  previousRejectedRequest: DocumentRagRequestResponse | null;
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

interface ConfirmAddRequestModalProps {
  doc: DocumentItem;
  previousRejectedRequest: DocumentRagRequestResponse | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

function ConfirmAddRequestModal({
  doc,
  previousRejectedRequest,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: ConfirmAddRequestModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isResend = previousRejectedRequest !== null;

  useEffect(() => {
    const winDoc = window.document;
    previousFocusRef.current = winDoc.activeElement as HTMLElement | null;
    const prevOverflow = winDoc.body.style.overflow;
    winDoc.body.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(focusFrame);
      winDoc.body.style.overflow = prevOverflow;
      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === "function") {
        prevEl.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!isSubmitting) {
          onClose();
        }
        return;
      }

      if (event.key === "Tab" && modalRef.current) {
        const focusables = getFocusableElements(modalRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = window.document.activeElement;

        if (event.shiftKey) {
          if (activeEl === first || !modalRef.current.contains(activeEl)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !modalRef.current.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  return (
    <div
      className={DOC_MODAL_OVERLAY}
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-add-request-title"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className={`${DOC_MODAL_PANEL} max-w-lg`}
      >
        <div className={`${DOC_MODAL_BODY} space-y-4`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                id="confirm-add-request-title"
                className="font-display text-[20px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-950)]"
              >
                {isResend
                  ? "Gửi lại yêu cầu thêm tài liệu"
                  : "Gửi yêu cầu thêm tài liệu"}
              </h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--ink-muted-hero)]">
                {isResend
                  ? "Xác nhận gửi lại yêu cầu thêm tài liệu này để Quản trị viên xem xét lại."
                  : "Sau khi gửi, Quản trị viên sẽ kiểm tra tài liệu trước khi đưa vào xử lý cho Chatbot."}
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => {
                if (!isSubmitting) onClose();
              }}
              disabled={isSubmitting}
              aria-label="Đóng hộp thoại xác nhận"
              className={DOC_MODAL_CLOSE_BTN}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] p-3 text-[13px] font-medium text-[var(--status-error-fg)]"
            >
              {errorMessage}
            </div>
          )}

          {isResend && previousRejectedRequest && (
            <div className="rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] p-3.5 text-[13px] text-[var(--status-error-fg)]">
              <p className="font-semibold">
                Lý do từ chối lần trước
                {previousRejectedRequest.reviewedAt
                  ? ` (${formatDateVi(previousRejectedRequest.reviewedAt)})`
                  : ""}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[var(--ink-950)]">
                {previousRejectedRequest.rejectionReason?.trim() ||
                  "Không có ghi chú lý do."}
              </p>
            </div>
          )}

          <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 border-y border-[var(--border-row)] py-3.5 sm:grid-cols-[120px_1fr]">
            <dt className="text-[13px] font-medium text-[var(--ink-subtle)]">
              Tên tài liệu
            </dt>
            <dd className="text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
              {doc.title}
            </dd>

            <dt className="text-[13px] font-medium text-[var(--ink-subtle)]">
              Tên tệp
            </dt>
            <dd className="text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
              {doc.originalFilename}{" "}
              <span className="whitespace-nowrap font-normal text-[var(--ink-subtle)] tabular-nums">
                ({formatFileSize(doc.sizeBytes)})
              </span>
            </dd>

            <dt className="text-[13px] font-medium text-[var(--ink-subtle)]">
              Quyền tải về
            </dt>
            <dd className="text-[14px] font-semibold text-[var(--ink-950)]">
              {doc.allowDownload
                ? "Cho phép sinh viên tải"
                : "Không cho phép tải"}
            </dd>

            {doc.description && (
              <>
                <dt className="text-[13px] font-medium text-[var(--ink-subtle)]">
                  Mô tả
                </dt>
                <dd className="text-[14px] font-medium text-[var(--ink-950)] [overflow-wrap:anywhere]">
                  {doc.description}
                </dd>
              </>
            )}
          </dl>
        </div>

        <div className={`${DOC_MODAL_FOOTER} flex justify-end gap-2.5`}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={DOC_BTN_MODAL_SECONDARY}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={DOC_BTN_MODAL_PRIMARY}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isResend ? "Xác nhận gửi lại" : "Xác nhận gửi"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdvisorDocumentsView() {
  const router = useRouter();
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AdvisorDocTab>("DOCUMENTS");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [requests, setRequests] = useState<DocumentRagRequestResponse[]>([]);
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [stageFilter, setStageFilter] = useState<DocumentStageFilter>("ALL");

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    type: "info" | "success" | "error";
    loading?: boolean;
    retryConflict?: boolean;
  } | null>(null);

  const [confirmingAdd, setConfirmingAdd] = useState<ConfirmAddState | null>(
    null
  );
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const [addModalError, setAddModalError] = useState<string | null>(null);
  const submittingAddRef = useRef(false);

  const [editingUpdateDoc, setEditingUpdateDoc] = useState<DocumentItem | null>(
    null
  );
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const [updateModalError, setUpdateModalError] = useState<string | null>(null);
  const submittingUpdateRef = useRef(false);

  const [confirmingDeleteDoc, setConfirmingDeleteDoc] =
    useState<DocumentItem | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const submittingDeleteRef = useRef(false);
  const [expandedRequestIds, setExpandedRequestIds] = useState<Set<string>>(
    () => new Set()
  );
  const [viewingDocumentId, setViewingDocumentId] = useState<string | null>(
    null
  );
  const isMountedRef = useRef(true);
  const reloadSeqRef = useRef(0);
  const workspace = useDocumentWorkspace();
  const { reloadFolders, syncViewSnapshot } = workspace;

  const pendingRequestId = useRef<string | null>(null);
  const scrollToRequestId = useRef<string | null>(null);
  const documentsSeq = useRef(0);
  const requestsSeq = useRef(0);

  const fetchDocuments = useCallback(async (): Promise<boolean> => {
    const seq = ++documentsSeq.current;
    try {
      setIsDocumentsLoading(true);
      setDocumentsError(null);
      const data = await documentService.getDocuments();
      if (seq !== documentsSeq.current) return false;
      setDocuments(data);
      return true;
    } catch (err: unknown) {
      if (seq !== documentsSeq.current) return false;
      if (err instanceof ApiClientError) {
        setDocumentsError(err.message);
      } else {
        setDocumentsError("Không thể tải danh sách tài liệu.");
      }
      return false;
    } finally {
      if (seq === documentsSeq.current) setIsDocumentsLoading(false);
    }
  }, []);

  const fetchRequests = useCallback(async (): Promise<boolean> => {
    const seq = ++requestsSeq.current;
    try {
      setIsRequestsLoading(true);
      setRequestsError(null);
      const data = await documentService.getMyRequests();
      if (seq !== requestsSeq.current || !isMountedRef.current) return false;
      setRequests(data);
      const id = pendingRequestId.current;
      if (id) {
        pendingRequestId.current = null;
        const found = data.some((item) => item.id === id);
        scrollToRequestId.current = found ? id : null;
        setExpandedRequestIds(new Set(found ? [id] : []));
        setBannerMessage(found ? null : {
          text: "Yêu cầu không còn trong lịch sử của bạn.",
          type: "info",
        });
        void router.replace({ pathname: router.pathname, query: { tab: "requests" } }, undefined, { shallow: true });
      }
      return true;
    } catch (err: unknown) {
      if (seq !== requestsSeq.current) return false;
      if (err instanceof ApiClientError) {
        setRequestsError(err.message);
      } else {
        setRequestsError("Không thể tải danh sách yêu cầu.");
      }
      return false;
    } finally {
      if (seq === requestsSeq.current) setIsRequestsLoading(false);
    }
  }, [router]);

  const reloadAfterConflict = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setBannerMessage({
      text: "Yêu cầu đã thay đổi. Đang tải lại danh sách…",
      type: "info",
      loading: true,
    });
    const [reqOk, docOk] = await Promise.all([
      fetchRequests(),
      fetchDocuments(),
    ]);
    if (!isMountedRef.current || reloadSeqRef.current !== seq) return;
    if (reqOk && docOk) {
      setBannerMessage({
        text: "Yêu cầu đã thay đổi trước đó. Danh sách đã được cập nhật.",
        type: "info",
      });
    } else {
      setBannerMessage({
        text: "Yêu cầu đã thay đổi. Chưa tải lại được danh sách.",
        type: "error",
        retryConflict: true,
      });
    }
  }, [fetchDocuments, fetchRequests]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    reloadFolders();
    try {
      await Promise.all([fetchDocuments(), fetchRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchDocuments, fetchRequests, isRefreshing, reloadFolders]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasLoaded = useRef(false);
  const requestId = router.query.requestId;
  useEffect(() => {
    if (!router.isReady || (!requestId && hasLoaded.current)) return;
    hasLoaded.current = true;
    pendingRequestId.current = typeof requestId === "string" ? requestId : null;
    if (pendingRequestId.current) setActiveTab("REQUESTS");
    void fetchDocuments();
    void fetchRequests();
  }, [router.isReady, requestId, fetchDocuments, fetchRequests]);

  useEffect(() => {
    const id = scrollToRequestId.current;
    if (!id || !expandedRequestIds.has(id) || isDocumentsLoading) return;
    scrollToRequestId.current = null;
    for (const prefix of ["mobile-request-detail-", "request-detail-"]) {
      const detail = document.getElementById(prefix + id);
      if (detail?.getClientRects().length) detail.scrollIntoView({ block: "center" });
    }
  }, [expandedRequestIds, isDocumentsLoading]);

  const documentMap = useMemo(() => {
    const map = new Map<string, DocumentItem>();
    for (const doc of documents) {
      map.set(doc.documentId, doc);
    }
    return map;
  }, [documents]);

  const activeViewingDocument = useMemo(
    () => (viewingDocumentId ? documentMap.get(viewingDocumentId) ?? null : null),
    [documentMap, viewingDocumentId]
  );

  const handleViewerAccessForbidden = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    const [docOk, reqOk] = await Promise.all([
      fetchDocuments(),
      fetchRequests(),
    ]);
    if (!isMountedRef.current || reloadSeqRef.current !== seq) return;
    if (docOk && reqOk) {
      setBannerMessage({
        text: "Trạng thái hoặc quyền truy cập tài liệu đã thay đổi. Danh sách đã được đồng bộ lại.",
        type: "info",
      });
    }
  }, [fetchDocuments, fetchRequests]);

  const ensureDocumentsTab = useCallback(() => {
    pendingRequestId.current = null;
    scrollToRequestId.current = null;
    if (router.query.requestId) {
      void router.replace({ pathname: router.pathname }, undefined, { shallow: true });
    }
    setActiveTab("DOCUMENTS");
  }, [router]);

  useEffect(() => {
    syncViewSnapshot({
      documents,
      advisorRequests: requests,
      currentUserId: user?.id,
      currentUserEmail: user?.email,
      onEnsureDocumentsTab: ensureDocumentsTab,
    });
  }, [syncViewSnapshot, documents, requests, user?.id, user?.email, ensureDocumentsTab]);

  const filteredDocuments = useMemo(
    () => workspace.scopedDocuments.filter((doc) => matchesDocumentStageFilter(doc, stageFilter)),
    [workspace.scopedDocuments, stageFilter]
  );
  const visibleDocumentIds = useMemo(
    () => filteredDocuments.map((doc) => doc.documentId),
    [filteredDocuments]
  );
  const selectedDocumentIds = useMemo(
    () => visibleDocumentIds.filter((id) => workspace.selected.has(id)),
    [visibleDocumentIds, workspace.selected]
  );

  const sortedRequests = useMemo(() => {
    return [...requests].sort((a, b) => {
      const ta = Date.parse(a.createdAt);
      const tb = Date.parse(b.createdAt);
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });
  }, [requests]);

  const sameDayMultiDocDates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const req of requests) {
      const key = `${req.documentId}::${formatDateVi(req.createdAt)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const multi = new Set<string>();
    for (const [key, count] of counts) {
      if (count > 1) {
        multi.add(key);
      }
    }
    return multi;
  }, [requests]);

  if (user && user.role !== "ADVISOR") {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-5 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
        <h2 className="mt-2 text-sm font-semibold text-red-800">
          Không có quyền truy cập
        </h2>
        <p className="mt-1 text-xs text-red-600">
          Trang này chỉ dành cho tài khoản Tư vấn viên.
        </p>
      </div>
    );
  }

  const isOwnedByCurrentAdvisor = (doc: DocumentItem): boolean => {
    if (!user) return false;
    const currentUserId =
      user.id !== undefined && user.id !== null
        ? String(user.id).trim().toLowerCase()
        : "";
    const uploaderId = doc.uploadedById?.trim().toLowerCase() ?? "";

    if (currentUserId && uploaderId) {
      return currentUserId === uploaderId;
    }
    if (uploaderId && !currentUserId) {
      return false;
    }

    const currentUserEmail = user.email?.trim().toLowerCase() ?? "";
    const uploaderEmail = doc.uploadedByEmail?.trim().toLowerCase() ?? "";
    return Boolean(
      currentUserEmail && uploaderEmail && currentUserEmail === uploaderEmail
    );
  };

  const handleUploadSuccess = (uploaded: DocumentUploadResponse) => {
    const newDoc: DocumentItem = {
      ...uploaded,
      uploadedById:
        user?.id !== undefined && user?.id !== null && String(user.id).trim()
          ? String(user.id)
          : null,
      uploadedByName: user?.fullName || user?.email || "Tư vấn viên",
      uploadedByEmail: user?.email,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    reloadSeqRef.current += 1;
    setBannerMessage({
      text: `Đã tải lên tài liệu "${uploaded.title}". Bạn có thể gửi yêu cầu để Quản trị viên xét duyệt.`,
      type: "success",
    });
  };

  const handleConfirmSendAddRequest = async () => {
    if (!confirmingAdd || submittingAddRef.current) return;

    const targetDoc = confirmingAdd.doc;
    const isResend = confirmingAdd.previousRejectedRequest !== null;

    const isOwner = isOwnedByCurrentAdvisor(targetDoc);

    if (!isOwner) {
      setAddModalError(
        !targetDoc.uploadedById && !targetDoc.uploadedByEmail
          ? "Thiếu thông tin người tải lên, không thể gửi yêu cầu."
          : "Bạn chỉ có thể gửi yêu cầu cho tài liệu do chính mình tải lên."
      );
      return;
    }

    if (validateDocumentDescription(targetDoc.description)) {
      setAddModalError("Vui lòng cập nhật mô tả bản nháp trước khi gửi duyệt.");
      return;
    }

    submittingAddRef.current = true;
    setIsSubmittingAdd(true);
    setAddModalError(null);

    try {
      await documentService.createAddRequest(targetDoc.documentId);
      const docTitle = targetDoc.title;
      setConfirmingAdd(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: isResend
          ? `Đã gửi lại yêu cầu thêm tài liệu "${docTitle}". Vui lòng chờ Quản trị viên xét duyệt.`
          : `Đã gửi yêu cầu thêm tài liệu "${docTitle}" thành công. Vui lòng chờ Quản trị viên xét duyệt.`,
        type: "success",
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setConfirmingAdd(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setAddModalError(
            "Bạn chỉ có thể gửi yêu cầu cho tài liệu do chính mình tải lên."
          );
        } else if (err.status === 404) {
          setAddModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setAddModalError(
            err.message || "Gửi yêu cầu thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setAddModalError(err.message);
      } else {
        setAddModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingAddRef.current = false;
      setIsSubmittingAdd(false);
    }
  };

  const handleSaveDraft = async (
    payload: CreateDocumentUpdateRequestPayload
  ) => {
    if (!editingUpdateDoc || submittingUpdateRef.current) return;

    const targetDoc = editingUpdateDoc;
    if (!isOwnedByCurrentAdvisor(targetDoc)) {
      setUpdateModalError(
        "Bạn chỉ có thể sửa bản nháp do chính mình tải lên."
      );
      return;
    }

    submittingUpdateRef.current = true;
    setIsSubmittingUpdate(true);
    setUpdateModalError(null);

    try {
      await documentService.updateDraft(targetDoc.documentId, payload);
      setEditingUpdateDoc(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: "Đã lưu thông tin bản nháp.",
        type: "success",
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setEditingUpdateDoc(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setUpdateModalError(
            "Bạn chỉ có thể sửa bản nháp do chính mình tải lên."
          );
        } else if (err.status === 404) {
          setUpdateModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setUpdateModalError(
            err.message || "Lưu bản nháp thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setUpdateModalError(err.message);
      } else {
        setUpdateModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingUpdateRef.current = false;
      setIsSubmittingUpdate(false);
    }
  };

  const handleConfirmSendDeleteRequest = async () => {
    if (!confirmingDeleteDoc || submittingDeleteRef.current) return;

    const targetDoc = confirmingDeleteDoc;
    if (!isOwnedByCurrentAdvisor(targetDoc)) {
      setDeleteModalError(
        "Bạn chỉ có thể gửi yêu cầu ngừng sử dụng cho tài liệu do chính mình tải lên."
      );
      return;
    }

    submittingDeleteRef.current = true;
    setIsSubmittingDelete(true);
    setDeleteModalError(null);

    try {
      const isDraft = targetDoc.lifecycleStatus === "DRAFT";
      if (isDraft) {
        await documentService.deleteDraft(targetDoc.documentId);
      } else {
        await documentService.createDeleteRequest(targetDoc.documentId);
      }
      setConfirmingDeleteDoc(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: isDraft
          ? "Đã xóa bản nháp."
          : "Đã gửi yêu cầu ngừng sử dụng. Tài liệu vẫn hoạt động cho đến khi được duyệt.",
        type: "success",
      });
      await Promise.all([fetchRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setConfirmingDeleteDoc(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setDeleteModalError(
            "Bạn chỉ có thể gửi yêu cầu ngừng sử dụng cho tài liệu do chính mình tải lên."
          );
        } else if (err.status === 404) {
          setDeleteModalError("Không tìm thấy thông tin tài liệu.");
        } else {
          setDeleteModalError(
            err.message || "Gửi yêu cầu ngừng sử dụng thất bại. Vui lòng thử lại."
          );
        }
      } else if (err instanceof Error) {
        setDeleteModalError(err.message);
      } else {
        setDeleteModalError(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ."
        );
      }
    } finally {
      submittingDeleteRef.current = false;
      setIsSubmittingDelete(false);
    }
  };

  const renderRequestCell = (doc: DocumentItem, compact = false) => {
    if (isRequestsLoading) {
      return <span className="text-[12px] text-[var(--ink-subtle)]">Đang kiểm tra...</span>;
    }

    if (requestsError) {
      return (
        <span className="text-[12px] text-[var(--status-error-fg)]">Không rõ trạng thái</span>
      );
    }

    const summary = summarizeDocumentRequests(requests, doc.documentId);
    const displayReq = summary.displayRequest;

    if (!displayReq) {
      return (
        <span className="inline-flex items-center text-[12px] font-medium text-[var(--ink-subtle)] whitespace-nowrap">
          Chưa gửi
        </span>
      );
    }

    const isReadyForChatbot =
      doc.lifecycleStatus === "ACTIVE" && doc.ragStatus === "READY";
    const typeLabel = compact
      ? REQUEST_TYPE_SHORT_LABELS[displayReq.requestType]
      : REQUEST_TYPE_LABELS[displayReq.requestType];

    return (
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
          <span className="text-[12px] font-medium text-[var(--ink-muted-hero)]">
            {typeLabel}
          </span>
          <DocumentRequestStatusBadge status={displayReq.status} />
        </div>
        {displayReq.requestType === "ADD" &&
          displayReq.status === "APPROVED" &&
          !isReadyForChatbot && (
            <p className="truncate text-[11.5px] text-[var(--ink-subtle)]">
              {doc.ragStatus === "FAILED"
                ? "Xử lý RAG thất bại"
                : "Chưa sẵn sàng cho Chatbot"}
            </p>
          )}
        {displayReq.status === "REJECTED" && displayReq.rejectionReason && (
          <p
            title={`Lý do từ chối: ${displayReq.rejectionReason}`}
            className={
              compact
                ? "truncate text-[11.5px] text-[var(--ink-muted-hero)]"
                : "max-w-xs text-[12px] text-[var(--ink-muted-hero)] [overflow-wrap:anywhere]"
            }
          >
            <span className="font-medium">Lý do: </span>
            {displayReq.rejectionReason}
          </p>
        )}
      </div>
    );
  };

  const isOwnUnindexedDraft = (doc: DocumentItem) =>
    isOwnedByCurrentAdvisor(doc) &&
    doc.lifecycleStatus === "DRAFT" &&
    doc.ragStatus === "NOT_INDEXED";

  const canRequestDiscontinuation = (doc: DocumentItem) =>
    isActiveReadyDocument(doc) &&
    isOwnedByCurrentAdvisor(doc) &&
    !isRequestsLoading &&
    !requestsError &&
    !summarizeDocumentRequests(requests, doc.documentId).hasPendingRequest;

  const renderDocumentTitle = (doc: DocumentItem, singleLine = false) =>
    isActiveReadyDocument(doc) || isOwnUnindexedDraft(doc) ? (
      <button
        type="button"
        title={doc.title}
        onClick={() => setViewingDocumentId(doc.documentId)}
        className={`max-w-full cursor-pointer rounded-sm text-left text-[var(--cobalt-start)] underline decoration-current/40 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
          singleLine ? "block w-full truncate" : "[overflow-wrap:anywhere]"
        }`}
      >
        {doc.title}
      </button>
    ) : (
      <span
        title={doc.title}
        className={singleLine ? "block w-full truncate" : "[overflow-wrap:anywhere]"}
      >
        {doc.title}
      </span>
    );

  const renderDraftActions = (doc: DocumentItem) => {
    if (!isOwnUnindexedDraft(doc) || isRequestsLoading || requestsError) return null;

    const summary = summarizeDocumentRequests(requests, doc.documentId);
    if (summary.hasPendingRequest || summary.hasApprovedAddRequest) return null;

    const previousRejectedRequest = summary.latestRejectedAddRequest;
    const needsDescription = Boolean(validateDocumentDescription(doc.description));
    const editFirst = needsDescription || Boolean(previousRejectedRequest);
    const editLabel = normalizeOptionalDescription(doc.description) ? "Sửa bản nháp" : "Bổ sung mô tả";
    const openEdit = () => {
      setUpdateModalError(null);
      setEditingUpdateDoc(doc);
    };
    const openSubmit = () => {
      setAddModalError(null);
      setConfirmingAdd({ doc, previousRejectedRequest });
    };

    return (
      <div className="inline-flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={editFirst ? openEdit : openSubmit}
          className={`${DOC_BTN_ROW_NEUTRAL} min-h-10 font-semibold text-[var(--cobalt-start)] @4xl:min-h-8`}
        >
          {editFirst ? editLabel : "Gửi duyệt"}
        </button>
        <DraftActionsMenu
          title={doc.title}
          secondaryLabel={previousRejectedRequest ? "Gửi lại yêu cầu" : "Sửa bản nháp"}
          onSecondaryAction={needsDescription ? undefined : previousRejectedRequest ? openSubmit : openEdit}
          onDelete={() => {
            setDeleteModalError(null);
            setConfirmingDeleteDoc(doc);
          }}
        />
      </div>
    );
  };


  const toggleRequestDetail = (requestId: string) => {
    setExpandedRequestIds((prev) => {
      const next = new Set(prev);
      if (next.has(requestId)) {
        next.delete(requestId);
      } else {
        next.add(requestId);
      }
      return next;
    });
  };

  const formatSentTime = (req: DocumentRagRequestResponse): string => {
    const day = formatDateVi(req.createdAt);
    return sameDayMultiDocDates.has(`${req.documentId}::${day}`)
      ? formatDateTimeVi(req.createdAt)
      : day;
  };

  const renderRequestExpandedDetails = (
    req: DocumentRagRequestResponse,
    doc?: DocumentItem
  ) => {
    const proposedDescText =
      normalizeOptionalDescription(req.proposedDescription) ?? "Không có mô tả";
    const allowDownloadLabel =
      req.proposedAllowDownload === null ||
      req.proposedAllowDownload === undefined
        ? "—"
        : req.proposedAllowDownload
          ? "Có"
          : "Không";

    return (
      <div className="space-y-3 text-[13px] text-[var(--ink-muted-hero)]">
        {req.requestType === "UPDATE" && (
          <div className="space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-white p-3.5">
            <p className="text-[12px] font-semibold text-[var(--ink-subtle)]">
              Nội dung yêu cầu
            </p>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-[140px_1fr]">
              <dt className="text-[var(--ink-subtle)]">Tên tài liệu</dt>
              <dd className="font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
                {req.proposedTitle?.trim() || "—"}
              </dd>
              <dt className="text-[var(--ink-subtle)]">Mô tả</dt>
              <dd className="whitespace-pre-wrap text-[var(--ink-muted-hero)] [overflow-wrap:anywhere]">
                {proposedDescText}
              </dd>
              <dt className="text-[var(--ink-subtle)]">Cho phép tải xuống</dt>
              <dd className="font-semibold text-[var(--ink-950)]">{allowDownloadLabel}</dd>
            </dl>
          </div>
        )}

        <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-[140px_1fr]">
          {doc?.originalFilename && (
            <>
              <dt className="text-[var(--ink-subtle)]">Tên tệp</dt>
              <dd className="text-[13px] font-medium text-[var(--ink-950)] [overflow-wrap:anywhere]">
                {doc.originalFilename}
              </dd>
            </>
          )}
          <dt className="text-[var(--ink-subtle)]">Thời điểm gửi</dt>
          <dd className="text-[var(--ink-950)]">{formatDateTimeVi(req.createdAt)}</dd>
          {req.reviewedByName && (
            <>
              <dt className="text-[var(--ink-subtle)]">Người xét duyệt</dt>
              <dd className="font-semibold text-[var(--ink-950)]">{req.reviewedByName}</dd>
            </>
          )}
          {req.reviewedAt && (
            <>
              <dt className="text-[var(--ink-subtle)]">Thời điểm xét duyệt</dt>
              <dd className="text-[var(--ink-950)]">{formatDateTimeVi(req.reviewedAt)}</dd>
            </>
          )}
          {req.status === "REJECTED" && req.rejectionReason && (
            <>
              <dt className="text-[var(--ink-subtle)]">Lý do từ chối</dt>
              <dd className="whitespace-pre-wrap text-[var(--ink-950)] [overflow-wrap:anywhere]">
                {req.rejectionReason}
              </dd>
            </>
          )}
        </dl>
      </div>
    );
  };

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-[22px] font-bold tracking-[-0.015em] text-[var(--ink-950)] sm:text-2xl">
              Quản lý tài liệu
            </h2>
            <p className="mt-1 text-[13px] text-[var(--ink-muted-hero)]">
              Tải lên tài liệu nháp (.pdf, .docx) và gửi yêu cầu thêm vào nguồn tri thức Chatbot.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRefreshing || isDocumentsLoading || isRequestsLoading}
              onClick={() => void handleRefresh()}
              className={DOC_BTN_HEADER_SECONDARY}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={() => {
                reloadSeqRef.current += 1;
                setBannerMessage(null);
                setIsUploadModalOpen(true);
              }}
              className={DOC_BTN_HEADER_PRIMARY}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Tải lên tài liệu</span>
            </button>
          </div>
        </div>

        {/* Thông báo kết quả */}
        {bannerMessage && (
          <div
            role={bannerMessage.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-4 py-2.5 text-[13px] ${
              bannerMessage.type === "success"
                ? "border-[var(--status-active-fg)]/30 bg-[var(--status-active-bg)] text-[var(--status-active-fg)]"
                : bannerMessage.type === "info"
                  ? "border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)] text-[var(--citation-amber-text)]"
                  : "border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] text-[var(--status-error-fg)]"
            }`}
          >
            <div className="flex items-center gap-2">
              {bannerMessage.loading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : bannerMessage.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span className="font-medium">{bannerMessage.text}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {bannerMessage.retryConflict && (
                <button
                  type="button"
                  onClick={() => void reloadAfterConflict()}
                  className="font-semibold underline hover:brightness-90 cursor-pointer"
                >
                  Thử lại
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  reloadSeqRef.current += 1;
                  setBannerMessage(null);
                }}
                aria-label="Đóng thông báo"
                className="rounded-md p-1 text-current/70 hover:text-current cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Cảnh báo lỗi tải yêu cầu khi đang ở Tab 1 */}
        {activeTab === "DOCUMENTS" && requestsError && !isRequestsLoading && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] px-4 py-2.5 text-[13px] text-[var(--status-error-fg)]"
          >
            <span>
              Không thể tải danh sách yêu cầu ({requestsError}). Tạm khóa thao tác gửi duyệt để tránh trùng lặp.
            </span>
            <button
              type="button"
              onClick={() => void fetchRequests()}
              className="font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[var(--border-card-flat)]">
          <button
            type="button"
            onClick={ensureDocumentsTab}
            className={`relative px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-[120ms] cursor-pointer ${
              activeTab === "DOCUMENTS"
                ? "text-[var(--cobalt-start)]"
                : "text-[var(--ink-muted-hero)] hover:text-[var(--ink-950)]"
            }`}
          >
            <span>
              Danh sách tài liệu (<span className="tabular-nums">{documents.length}</span>)
            </span>
            {activeTab === "DOCUMENTS" && (
              <motion.span
                layoutId="advisor-docs-tab-indicator"
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--cobalt-start)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("REQUESTS")}
            className={`relative px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-[120ms] cursor-pointer ${
              activeTab === "REQUESTS"
                ? "text-[var(--cobalt-start)]"
                : "text-[var(--ink-muted-hero)] hover:text-[var(--ink-950)]"
            }`}
          >
            <span>
              Yêu cầu đã gửi (<span className="tabular-nums">{requests.length}</span>)
            </span>
            {activeTab === "REQUESTS" && (
              <motion.span
                layoutId="advisor-docs-tab-indicator"
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--cobalt-start)]"
              />
            )}
          </button>
        </div>

        {activeTab === "DOCUMENTS" ? (
          <>
            {/* Thanh vòng đời 5 trạng thái & Tìm kiếm */}
            <div className="space-y-3">
              <DocumentPipelineBar
                documents={workspace.scopedDocuments}
                activeFilter={stageFilter}
                onSelectFilter={setStageFilter}
                layoutIdPrefix="advisor-docs"
              />
              <DocumentOrganizationControls
                stageFilter={stageFilter}
                onResetStageFilter={() => setStageFilter("ALL")}
              />
            </div>

            {isDocumentsLoading ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                <div className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--cobalt-start)]" />
                  <span>Đang tải danh sách tài liệu...</span>
                </div>
              </div>
            ) : documentsError ? (
              <div className={DOC_ERROR_STATE_CARD}>
                <p>{documentsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchDocuments()}
                  className="mt-2 font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className={DOC_EMPTY_STATE_CARD}>
                {workspace.activeFolder ? (
                  <>
                    <p>Không tìm thấy tài liệu phù hợp trong “{workspace.activeFolder.name}”.</p>
                    <button type="button" className="mt-2 font-medium text-[var(--cobalt-start)] underline cursor-pointer" onClick={() => workspace.resetAllFilters()}>
                      Xem tất cả tài liệu
                    </button>
                  </>
                ) : documents.length === 0
                  ? 'Chưa có tài liệu nào. Nhấn "Tải lên tài liệu" để thêm tệp mới.'
                  : (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với bộ lọc hiện tại.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[var(--cobalt-start)] underline cursor-pointer"
                        onClick={() => {
                          workspace.resetAllFilters();
                          setStageFilter("ALL");
                        }}
                      >
                        Xóa bộ lọc
                      </button>
                    </>
                  )}
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="space-y-3 @4xl:hidden">
                  {filteredDocuments.map((doc) => {
                    const actionNode = renderDraftActions(doc);
                    const showFilename = !isTitleDuplicateOfFilename(
                      doc.title,
                      doc.originalFilename
                    );
                    return (
                      <div
                        key={doc.documentId}
                        className={DOC_MOBILE_CARD}
                      >
                        <div>
                          <div className="flex items-start gap-2">
                            <DocumentSelection doc={doc} />
                            <div className="mt-0.5 shrink-0">
                              <DocumentFormatBadge
                                filename={doc.originalFilename}
                                mimeType={doc.mimeType}
                              />
                            </div>
                            <p className="min-w-0 flex-1 text-[14px] font-semibold text-[var(--ink-950)]">
                              {renderDocumentTitle(doc)}
                            </p>
                          </div>
                          {showFilename && (
                            <p className="mt-1 truncate pl-6 text-[12px] font-medium text-[var(--ink-muted-hero)]" title={doc.originalFilename}>
                              {doc.originalFilename}
                            </p>
                          )}
                          {doc.description && (
                            <p className="mt-0.5 line-clamp-1 pl-6 text-[12.5px] text-[var(--ink-muted-hero)]">
                              {doc.description}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-6 text-[12px] text-[var(--ink-subtle)]">
                            <span className="tabular-nums">{formatFileSize(doc.sizeBytes)}</span>
                            <span>·</span>
                            <span>{isOwnedByCurrentAdvisor(doc) ? "Tôi tải lên" : doc.uploadedByName || "—"}</span>
                            {!doc.allowDownload && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-medium text-[#475569]">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  Không cho tải
                                </span>
                              </>
                            )}
                          </div>
                          <div className="pl-6">
                            <DocumentFolderBadges docId={doc.documentId} maxVisible={2} />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentUnifiedStatusBadge
                            lifecycleStatus={doc.lifecycleStatus}
                            ragStatus={doc.ragStatus}
                            tooltip={
                              doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED"
                                ? "Chờ Quản trị viên xử lý lại"
                                : undefined
                            }
                          />
                        </div>

                        <div className="space-y-1.5 border-t border-[var(--border-row)] pt-2.5 text-[12px]">
                          <div className="flex items-center justify-between gap-2 text-[var(--ink-subtle)]">
                            <span>Yêu cầu gần nhất:</span>
                            <span className="tabular-nums">
                              {formatDateVi(doc.createdAt)}
                            </span>
                          </div>
                          <div>{renderRequestCell(doc)}</div>
                        </div>

                        <div className="space-y-2 border-t border-[var(--border-row)] pt-2.5">
                          <DocumentFolderAssignButton doc={doc} fullWidth />
                          {actionNode}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className={`hidden ${DOC_CARD_SURFACE} @4xl:block`}>
                  <div className="doc-thin-scrollbar overflow-x-auto">
                    <table className="w-full table-fixed text-left text-[13px]">
                      <thead className={DOC_TABLE_HEAD}>
                        <tr>
                          <th className={DOC_TABLE_HEAD_CELL}>
                            <div className="flex items-center gap-2.5">
                              <DocumentSelectAllCheckbox visibleIds={visibleDocumentIds} />
                              <span>Tài liệu</span>
                            </div>
                          </th>
                          <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Trạng thái
                          </th>
                          <th className={`w-[206px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Yêu cầu gần nhất
                          </th>
                          <th className={`w-[92px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                            Ngày tạo
                          </th>
                          <th className={`w-[224px] ${DOC_TABLE_HEAD_CELL} text-right whitespace-nowrap`}>
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className={DOC_TABLE_BODY}>
                        {filteredDocuments.map((doc) => {
                          const showFilename = !isTitleDuplicateOfFilename(
                            doc.title,
                            doc.originalFilename
                          );
                          const hasFolders = workspace.foldersByDocId.has(doc.documentId);
                          return (
                            <tr
                              key={doc.documentId}
                              className={DOC_TABLE_ROW}
                            >
                              <td className={`${DOC_TABLE_CELL} min-w-0 align-middle`}>
                                <div className="flex items-center gap-2 min-w-0">
                                  <DocumentSelection doc={doc} />
                                  <DocumentFormatBadge
                                    filename={doc.originalFilename}
                                    mimeType={doc.mimeType}
                                  />
                                  <div className="min-w-0 flex-1 text-[13.5px] font-semibold leading-snug text-[var(--ink-950)]">
                                    {renderDocumentTitle(doc, true)}
                                  </div>
                                </div>
                                <div className="mt-1 flex min-w-0 items-center gap-1.5 pl-6 text-[12px] text-[var(--ink-subtle)]">
                                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                                    {formatFileSize(doc.sizeBytes)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    title={doc.uploadedByEmail ?? undefined}
                                    className="shrink-0 whitespace-nowrap"
                                  >
                                    {isOwnedByCurrentAdvisor(doc)
                                      ? "Tôi tải lên"
                                      : doc.uploadedByName || "—"}
                                  </span>
                                  {!doc.allowDownload && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11.5px] font-medium text-[#475569]">
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        <span>Không cho tải</span>
                                      </span>
                                    </>
                                  )}
                                  {showFilename && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        title={doc.originalFilename}
                                        className="min-w-0 truncate"
                                      >
                                        {doc.originalFilename}
                                      </span>
                                    </>
                                  )}
                                  {hasFolders && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <DocumentFolderBadges
                                        docId={doc.documentId}
                                        maxVisible={1}
                                        inline
                                      />
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle whitespace-nowrap`}>
                                <DocumentUnifiedStatusBadge
                                  lifecycleStatus={doc.lifecycleStatus}
                                  ragStatus={doc.ragStatus}
                                  tooltip={
                                    doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED"
                                      ? "Chờ Quản trị viên xử lý lại"
                                      : undefined
                                  }
                                />
                              </td>
                              <td className={`${DOC_TABLE_CELL} min-w-0 align-middle`}>
                                {renderRequestCell(doc, true)}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle text-[12.5px] text-[var(--ink-muted-hero)] tabular-nums whitespace-nowrap`}>
                                {formatDateVi(doc.createdAt)}
                              </td>
                              <td className={`${DOC_TABLE_CELL} align-middle text-right whitespace-nowrap`}>
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {renderDraftActions(doc)}
                                  <DocumentFolderAssignButton doc={doc} compactIcon />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <DocumentBulkActionBar selectedIds={selectedDocumentIds} />
              </>
            )}
          </>
        ) : isRequestsLoading ? (
          <div className={DOC_EMPTY_STATE_CARD}>
            <div className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--cobalt-start)]" />
              <span>Đang tải danh sách yêu cầu...</span>
            </div>
          </div>
        ) : requestsError ? (
          <div className={DOC_ERROR_STATE_CARD}>
            <p>{requestsError}</p>
            <button
              type="button"
              onClick={() => void fetchRequests()}
              className="mt-2 font-semibold text-[var(--cobalt-start)] hover:underline cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className={DOC_EMPTY_STATE_CARD}>
            Chưa có yêu cầu nào được gửi.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="space-y-3 @4xl:hidden">
              {sortedRequests.map((req) => {
                const doc = documentMap.get(req.documentId);
                const isExpanded = expandedRequestIds.has(req.id);
                const detailId = `mobile-request-detail-${req.id}`;
                return (
                  <div
                    key={req.id}
                    className={DOC_MOBILE_CARD}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 line-clamp-2 text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]">
                        {req.documentTitle}
                      </p>
                      <DocumentRequestTypeBadge type={req.requestType} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <DocumentRequestStatusBadge status={req.status} />
                      <span className="text-[12px] text-[var(--ink-subtle)] tabular-nums">
                        {formatSentTime(req)}
                      </span>
                    </div>

                    {req.status === "REJECTED" && req.rejectionReason && (
                      <p className="line-clamp-2 text-[13px] text-[var(--ink-muted-hero)] [overflow-wrap:anywhere]">
                        <span className="font-semibold text-[var(--status-error-fg)]">Lý do: </span>
                        {req.rejectionReason}
                      </p>
                    )}

                    <div className="flex justify-end border-t border-[var(--border-row)] pt-2.5">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={detailId}
                        onClick={() => toggleRequestDetail(req.id)}
                        className={`${DOC_BTN_ROW_NEUTRAL} ${DOC_BTN_MOBILE_MODIFIER}`}
                      >
                        <span>{isExpanded ? "Thu gọn" : "Chi tiết"}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-[120ms] ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {isExpanded && (
                      <div
                        id={detailId}
                        className="border-t border-[var(--border-row)] pt-2.5"
                      >
                        {renderRequestExpandedDetails(req, doc)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className={`hidden ${DOC_CARD_SURFACE} @4xl:block`}>
              <div className="doc-thin-scrollbar overflow-x-auto">
                <table className="w-full table-fixed text-left text-[13px]">
                  <thead className={DOC_TABLE_HEAD}>
                    <tr>
                      <th className={`w-[126px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                        Loại yêu cầu
                      </th>
                      <th className={DOC_TABLE_HEAD_CELL}>Tài liệu</th>
                      <th className={`w-[126px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                        Ngày gửi
                      </th>
                      <th className={`w-[190px] lg:w-[220px] xl:w-[260px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                        Trạng thái
                      </th>
                      <th className={`w-[106px] ${DOC_TABLE_HEAD_CELL} text-right whitespace-nowrap`}>
                        Chi tiết
                      </th>
                    </tr>
                  </thead>
                  <tbody className={DOC_TABLE_BODY}>
                    {sortedRequests.map((req) => {
                      const doc = documentMap.get(req.documentId);
                      const isExpanded = expandedRequestIds.has(req.id);
                      const detailId = `request-detail-${req.id}`;

                      return (
                        <Fragment key={req.id}>
                          <tr className={DOC_TABLE_ROW}>
                            <td className={`${DOC_TABLE_CELL} align-top whitespace-nowrap`}>
                              <DocumentRequestTypeBadge type={req.requestType} />
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top`}>
                              <p
                                className="line-clamp-2 text-[14px] font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere]"
                                title={req.documentTitle}
                              >
                                {req.documentTitle}
                              </p>
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top text-[12.5px] text-[var(--ink-muted-hero)] tabular-nums whitespace-nowrap`}>
                              {formatSentTime(req)}
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top`}>
                              <div className="space-y-1">
                                <DocumentRequestStatusBadge status={req.status} />
                                {req.status === "REJECTED" &&
                                  req.rejectionReason && (
                                    <p
                                      className="line-clamp-2 text-[12.5px] leading-relaxed text-[var(--ink-muted-hero)] [overflow-wrap:anywhere]"
                                      title={req.rejectionReason}
                                    >
                                      <span className="font-semibold text-[var(--status-error-fg)]">
                                        Lý do:{" "}
                                      </span>
                                      {req.rejectionReason}
                                    </p>
                                  )}
                              </div>
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-top text-right whitespace-nowrap`}>
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={detailId}
                                onClick={() => toggleRequestDetail(req.id)}
                                className={DOC_BTN_ROW_NEUTRAL}
                              >
                                <span>{isExpanded ? "Thu gọn" : "Chi tiết"}</span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform duration-[120ms] ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr id={detailId} className="bg-[var(--surface-subtle)]">
                              <td colSpan={5} className="px-3.5 py-3.5">
                                {renderRequestExpandedDetails(req, doc)}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Upload */}
      <DocumentUploadModal
        open={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      {/* Modal Xác nhận Gửi / Gửi lại yêu cầu Thêm mới */}
      {confirmingAdd && (
        <ConfirmAddRequestModal
          key={confirmingAdd.doc.documentId}
          doc={confirmingAdd.doc}
          previousRejectedRequest={confirmingAdd.previousRejectedRequest}
          isSubmitting={isSubmittingAdd}
          errorMessage={addModalError}
          onClose={() => {
            if (!isSubmittingAdd) {
              setConfirmingAdd(null);
              setAddModalError(null);
            }
          }}
          onConfirm={() => void handleConfirmSendAddRequest()}
        />
      )}

      {/* Modal Yêu cầu cập nhật metadata */}
      <DocumentUpdateRequestModal
        open={editingUpdateDoc !== null}
        document={editingUpdateDoc}
        isSubmitting={isSubmittingUpdate}
        errorMessage={updateModalError}
        onClose={() => {
          if (!isSubmittingUpdate) {
            setEditingUpdateDoc(null);
            setUpdateModalError(null);
          }
        }}
        onSubmit={handleSaveDraft}
      />

      {/* Modal Yêu cầu ngừng sử dụng tài liệu */}
      <DocumentDeleteRequestModal
        open={confirmingDeleteDoc !== null}
        document={confirmingDeleteDoc}
        isSubmitting={isSubmittingDelete}
        errorMessage={deleteModalError}
        onClose={() => {
          if (!isSubmittingDelete) {
            setConfirmingDeleteDoc(null);
            setDeleteModalError(null);
          }
        }}
        onConfirm={handleConfirmSendDeleteRequest}
      />

      {/* Modal Xem chi tiết tài liệu (khóa nội dung khi PROCESSING / FAILED) */}
      <DocumentReviewModal
        open={viewingDocumentId !== null}
        request={null}
        document={activeViewingDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        lockProcessingAndFailedContent={true}
        onAccessForbidden={handleViewerAccessForbidden}
        onRequestDiscontinuation={
          activeViewingDocument && canRequestDiscontinuation(activeViewingDocument)
            ? () => {
                setViewingDocumentId(null);
                setDeleteModalError(null);
                setConfirmingDeleteDoc(activeViewingDocument);
              }
            : undefined
        }
        onClose={() => setViewingDocumentId(null)}
      />
    </>
  );
}
