import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/router";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FolderPlus,
  Loader2,
  Lock,
  Menu,
  RefreshCw,
  ShieldAlert,
  X,
} from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { useAppLayout } from "@/layouts/AppLayout";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { useDocumentSync } from "@/hooks/useDocumentSync";
import { documentService } from "@/services/document.service";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  DocumentItem,
  DocumentRagRequestResponse,
} from "@/types/document";
import { validateDocumentDescription } from "@/validations/document.validation";
import { DocumentNotifications } from "@/components/documents/DocumentNotifications";
import { DocumentOrganizationControls } from "@/components/documents/DocumentOrganizationControls";
import { DocumentFolderBreadcrumb } from "@/components/documents/DocumentFolderBreadcrumb";
import { DocumentTableSkeleton } from "@/components/documents/DocumentTableSkeleton";
import {
  DocumentFolderBadges,
  FolderAssignSheet,
} from "@/components/documents/DocumentFolderActions";
import {
  DocumentMobileSelectionBar,
  DocumentRowSelectSlot,
  DocumentTableSelectionHeader,
} from "@/components/documents/DocumentSelectionControls";
import { DocumentBulkActionBar } from "@/components/documents/DocumentBulkActionBar";
import { DocumentReviewModal } from "@/components/documents/DocumentReviewModal";
import { DocumentChangeReviewModal } from "@/components/documents/DocumentChangeReviewModal";
import { DocumentQuickInfoDrawer } from "@/components/documents/DocumentQuickInfoDrawer";
import {
  DocumentRowActionsMenu,
  type DocumentRowActionItem,
} from "@/components/documents/DocumentRowActionsMenu";
import {
  matchesDocumentStageFilter,
  type DocumentStageFilter,
} from "@/components/documents/DocumentPipelineBar";
import {
  DEFAULT_DOCUMENT_EXTRA_FILTERS,
  applyDocumentExtraFilters,
  findDuplicateDocumentTitles,
  listAvailableUploaders,
  type DocumentExtraFilters,
} from "@/components/documents/documentFilters";
import {
  DocumentRequestTypeBadge,
  DocumentUnifiedStatusBadge,
  formatDateVi,
  formatDistinguishingFilename,
  formatFileSizeCompact,
  isPdfDocument,
} from "@/components/documents/DocumentStatusBadges";
import {
  DOC_BTN_ICON_ONLY,
  DOC_BTN_ROW_ACTION_DANGER,
  DOC_BTN_ROW_REVIEW_SUBTLE,
  DOC_EMPTY_STATE_CARD,
  DOC_ERROR_STATE_CARD,
  DOC_TABLE_BODY,
  DOC_TABLE_CELL,
  DOC_TABLE_HEAD,
  DOC_TABLE_HEAD_CELL,
  DOC_TABLE_ROW,
  DOC_TABLE_ROW_SELECTED,
} from "@/components/documents/documentTableStyles";

type AdminDocTab = "REPOSITORY" | "PENDING_REQUESTS";

type ReviewTarget =
  | { type: "REQUEST"; request: DocumentRagRequestResponse }
  | { type: "DOCUMENT"; documentId: string };

export function AdminDocumentsView() {
  const { user } = useAuth();
  const router = useRouter();
  const { openSidebar } = useAppLayout();
  const workspace = useDocumentWorkspace();
  const { reloadFolders, syncViewSnapshot, exitSelectionMode, pruneSelection } =
    workspace;

  const fromSidebar = router.query.tab === "auto";
  const activeTab: AdminDocTab =
    router.query.tab === "requests" || fromSidebar ? "PENDING_REQUESTS" : "REPOSITORY";

  const pendingRequestId = useRef<string | null>(null);
  const chooseTabAfterLoad = useRef(false);
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const savedDocScrollRef = useRef(0);

  const setActiveTab = useCallback(
    (tab: AdminDocTab) => {
      if (tab === activeTab && !fromSidebar) return;
      chooseTabAfterLoad.current = false;
      pendingRequestId.current = null;
      exitSelectionMode();
      if (activeTab === "REPOSITORY" && mainScrollRef.current) {
        savedDocScrollRef.current = mainScrollRef.current.scrollTop;
      }
      const query = { ...router.query };
      delete query.requestId;
      if (tab === "PENDING_REQUESTS") {
        query.tab = "requests";
      } else {
        query.tab = "repository";
      }
      void router.push({ pathname: router.pathname, query }, undefined, {
        shallow: true,
      });
    },
    [activeTab, exitSelectionMode, fromSidebar, router]
  );

  useEffect(() => {
    if (activeTab === "REPOSITORY" && mainScrollRef.current) {
      const targetTop = savedDocScrollRef.current;
      window.requestAnimationFrame(() => {
        if (mainScrollRef.current) {
          mainScrollRef.current.scrollTop = targetTop;
        }
      });
    }
  }, [activeTab]);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [requests, setRequests] = useState<DocumentRagRequestResponse[]>([]);
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const retryingRef = useRef(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const [stageFilter, setStageFilter] = useState<DocumentStageFilter>("ALL");
  const [extraFilters, setExtraFilters] = useState<DocumentExtraFilters>(
    DEFAULT_DOCUMENT_EXTRA_FILTERS
  );

  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    type: "info" | "success" | "error";
    loading?: boolean;
    retryConflict?: boolean;
  } | null>(null);

  const [quickInfoDocId, setQuickInfoDocId] = useState<string | null>(null);
  const [rowFolderTarget, setRowFolderTarget] = useState<{
    doc: DocumentItem;
    anchorEl: HTMLElement | null;
  } | null>(null);

  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [submittingAction, setSubmittingAction] = useState<
    "APPROVE" | "REJECT" | null
  >(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const submittingDecisionRef = useRef(false);
  const isMountedRef = useRef(true);
  const reloadSeqRef = useRef(0);

  const documentsSeq = useRef(0);
  const requestsSeq = useRef(0);

  const fetchDocuments = useCallback(async (silent = false): Promise<boolean> => {
    const seq = ++documentsSeq.current;
    try {
      if (!silent) {
        setIsDocumentsLoading(true);
        setDocumentsError(null);
      }
      const data = await documentService.getDocuments();
      if (seq !== documentsSeq.current || !isMountedRef.current) return false;
      setDocumentsError(null);
      setDocuments(data);
      return true;
    } catch (err: unknown) {
      if (seq !== documentsSeq.current || silent) return false;
      setDocumentsError(
        err instanceof ApiClientError ? err.message : "Không thể tải kho tài liệu."
      );
      return false;
    } finally {
      if (seq === documentsSeq.current) setIsDocumentsLoading(false);
    }
  }, []);

  const fetchPendingRequests = useCallback(async (silent = false): Promise<boolean> => {
    const seq = ++requestsSeq.current;
    try {
      if (!silent) {
        setIsRequestsLoading(true);
        setRequestsError(null);
      }
      const data = await documentService.getPendingRequests();
      if (seq !== requestsSeq.current || !isMountedRef.current) return false;
      setRequestsError(null);
      setRequests(data);
      if (silent) {
        setReviewTarget((current) =>
          current?.type === "REQUEST" && !data.some((item) => item.id === current.request.id)
            ? null
            : current
        );
        return true;
      }
      const id = pendingRequestId.current;
      if (id) {
        pendingRequestId.current = null;
        const request = data.find((item) => item.id === id);
        setDecisionError(null);
        setReviewTarget(request ? { type: "REQUEST", request } : null);
        setBannerMessage(request ? null : {
          text: "Yêu cầu đã được xử lý hoặc không còn trong danh sách chờ duyệt.",
          type: "info",
        });
        void router.replace({ pathname: router.pathname, query: { tab: "requests" } }, undefined, { shallow: true });
      } else if (chooseTabAfterLoad.current) {
        chooseTabAfterLoad.current = false;
        const tab = data.length > 0 ? "requests" : "repository";
        void router.replace({ pathname: router.pathname, query: { tab } }, undefined, { shallow: true });
      }
      return true;
    } catch (err: unknown) {
      if (seq !== requestsSeq.current || silent) return false;
      setRequestsError(
        err instanceof ApiClientError
          ? err.message
          : "Không thể tải danh sách yêu cầu chờ duyệt."
      );
      return false;
    } finally {
      if (seq === requestsSeq.current) setIsRequestsLoading(false);
    }
  }, [router]);

  const initialLoadReady = useDocumentSync({
    hasProcessing: documents.some((doc) => doc.ragStatus === "PROCESSING"),
    busy: isDocumentsLoading || isRequestsLoading || Boolean(submittingAction) || isRetrying,
    fetchDocuments,
    fetchRequests: fetchPendingRequests,
  });

  const reloadAfterConflict = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setBannerMessage({
      text: "Yêu cầu đã thay đổi. Đang tải lại danh sách…",
      type: "info",
      loading: true,
    });
    const [reqOk, docOk] = await Promise.all([
      fetchPendingRequests(),
      fetchDocuments(),
    ]);
    if (!isMountedRef.current || reloadSeqRef.current !== seq) return;
    if (reqOk && docOk) {
      setBannerMessage({
        text: "Yêu cầu đã được xử lý trước đó. Danh sách đã cập nhật.",
        type: "info",
      });
    } else {
      setBannerMessage({
        text: "Yêu cầu đã thay đổi. Chưa tải lại được danh sách.",
        type: "error",
        retryConflict: true,
      });
    }
  }, [fetchDocuments, fetchPendingRequests]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    reloadFolders();
    try {
      await Promise.all([fetchDocuments(), fetchPendingRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchDocuments, fetchPendingRequests, isRefreshing, reloadFolders]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasLoaded = useRef(false);
  const requestId = router.query.requestId;
  useEffect(() => {
    if (!router.isReady || !initialLoadReady) return;
    chooseTabAfterLoad.current = fromSidebar && !requestId;
    if (!requestId && !fromSidebar && hasLoaded.current) return;
    pendingRequestId.current = typeof requestId === "string" ? requestId : null;
    if (fromSidebar) exitSelectionMode();
    void fetchDocuments();
    hasLoaded.current = true;
    void fetchPendingRequests();
  }, [router.isReady, initialLoadReady, requestId, fromSidebar, exitSelectionMode, fetchDocuments, fetchPendingRequests]);

  const documentMap = useMemo(() => {
    const map = new Map<string, DocumentItem>();
    for (const doc of documents) {
      map.set(doc.documentId, doc);
    }
    return map;
  }, [documents]);

  const pendingRequestByDocId = useMemo(() => {
    const map = new Map<string, DocumentRagRequestResponse>();
    for (const req of requests) {
      if (req.status === "PENDING") {
        map.set(req.documentId, req);
      }
    }
    return map;
  }, [requests]);

  const ensureRepositoryTab = useCallback(() => {
    setActiveTab("REPOSITORY");
  }, [setActiveTab]);

  useEffect(() => {
    syncViewSnapshot({
      documents,
      currentUserId: user?.id,
      currentUserEmail: user?.email,
      activeSection: activeTab === "PENDING_REQUESTS" ? "REQUESTS" : "DOCUMENTS",
      onEnsureDocumentsTab: ensureRepositoryTab,
    });
  }, [
    syncViewSnapshot,
    documents,
    user?.id,
    user?.email,
    activeTab,
    ensureRepositoryTab,
  ]);

  const availableUploaders = useMemo(
    () => listAvailableUploaders(documents),
    [documents]
  );

  const documentsAfterExtraFilters = useMemo(
    () => applyDocumentExtraFilters(workspace.scopedDocuments, extraFilters),
    [workspace.scopedDocuments, extraFilters]
  );

  const filteredDocuments = useMemo(
    () =>
      documentsAfterExtraFilters.filter((doc) =>
        matchesDocumentStageFilter(doc, stageFilter)
      ),
    [documentsAfterExtraFilters, stageFilter]
  );

  const duplicateTitles = useMemo(
    () => findDuplicateDocumentTitles(filteredDocuments),
    [filteredDocuments]
  );

  const visibleDocumentIds = useMemo(
    () => filteredDocuments.map((doc) => doc.documentId),
    [filteredDocuments]
  );
  const selectedDocumentIds = useMemo(
    () => visibleDocumentIds.filter((id) => workspace.selected.has(id)),
    [visibleDocumentIds, workspace.selected]
  );

  useEffect(() => {
    pruneSelection(visibleDocumentIds);
  }, [pruneSelection, visibleDocumentIds]);

  useEffect(() => {
    if (activeTab !== "REPOSITORY" || !workspace.isSelectionMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (window.document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      exitSelectionMode();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, exitSelectionMode, workspace.isSelectionMode]);

  const quickInfoDocument = useMemo(
    () => (quickInfoDocId ? documentMap.get(quickInfoDocId) ?? null : null),
    [documentMap, quickInfoDocId]
  );

  const handleOpenRequestReview = useCallback(
    (req: DocumentRagRequestResponse) => {
      setDecisionError(null);
      setReviewTarget((prev) => {
        if (prev?.type === "REQUEST" && prev.request.id === req.id) {
          return prev;
        }
        return { type: "REQUEST", request: req };
      });
    },
    []
  );

  const handleOpenDocumentView = useCallback((doc: DocumentItem) => {
    setDecisionError(null);
    setReviewTarget({ type: "DOCUMENT", documentId: doc.documentId });
  }, []);

  const handleRetryRag = useCallback(
    async (doc: DocumentItem) => {
      if (
        doc.lifecycleStatus !== "DRAFT" ||
        doc.ragStatus !== "FAILED" ||
        retryingRef.current
      ) {
        return;
      }
      retryingRef.current = true;
      setIsRetrying(true);
      try {
        await documentService.retryRag(doc.documentId);
        setBannerMessage({
          text: `Đã kích hoạt xử lý lại “${doc.title}”. Tài liệu đang ở trạng thái Đang xử lý.`,
          type: "success",
        });
        await fetchDocuments();
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 409) {
          await reloadAfterConflict();
        } else {
          setBannerMessage({
            text:
              error instanceof ApiClientError
                ? error.message
                : "Không thể kích hoạt xử lý lại tài liệu.",
            type: "error",
          });
        }
      } finally {
        retryingRef.current = false;
        setIsRetrying(false);
      }
    },
    [fetchDocuments, reloadAfterConflict]
  );

  const handleDownloadDocument = useCallback(async (doc: DocumentItem) => {
    if (!doc.allowDownload || doc.lifecycleStatus === "ARCHIVED") return;
    try {
      const { blob, filename } = await documentService.downloadDocument(doc.documentId);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename || doc.originalFilename || doc.title;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      setBannerMessage({
        text:
          err instanceof ApiClientError
            ? err.message
            : "Không thể tải tệp gốc. Vui lòng thử lại.",
        type: "error",
      });
    }
  }, []);

  if (user && user.role !== "ADMIN") {
    return (
      <div className="m-6 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-6 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#B91C1C]" />
        <h2 className="mt-2 text-sm font-semibold text-[#B91C1C]">
          Không có quyền truy cập
        </h2>
        <p className="mt-1 text-xs text-[#7F1D1D]">
          Trang này chỉ dành cho tài khoản Quản trị viên.
        </p>
      </div>
    );
  }

  const handleReviewConflict = async () => {
    setReviewTarget(null);
    setDecisionError(null);
    await reloadAfterConflict();
  };

  const handleApproveRequest = async (req: DocumentRagRequestResponse) => {
    const targetDoc = documentMap.get(req.documentId);
    const effectiveLifecycle =
      targetDoc?.lifecycleStatus ?? req.documentLifecycleStatus;
    const isEligibleForApproval =
      req.requestType === "ADD"
        ? Boolean(
            targetDoc &&
              targetDoc.lifecycleStatus === "DRAFT" &&
              targetDoc.ragStatus === "NOT_INDEXED" &&
              !validateDocumentDescription(targetDoc.description)
          )
        : req.requestType === "DELETE" &&
          effectiveLifecycle === "ACTIVE" &&
          (targetDoc?.ragStatus ?? req.documentRagStatus) === "READY";

    if (
      submittingDecisionRef.current ||
      req.status !== "PENDING" ||
      isDocumentsLoading ||
      Boolean(documentsError) ||
      !isEligibleForApproval
    ) {
      return;
    }

    submittingDecisionRef.current = true;
    setSubmittingAction("APPROVE");
    setDecisionError(null);
    reloadSeqRef.current += 1;
    setBannerMessage(null);

    try {
      await documentService.approveRequest(req.id);
      if (req.requestType === "DELETE") {
        documentService.evictDocumentPreviewCache(req.documentId);
      }
      setReviewTarget(null);
      const successText =
        req.requestType === "DELETE"
          ? `Đã phê duyệt ngừng sử dụng tài liệu “${req.documentTitle}”. Tài liệu đã chuyển sang Đã lưu trữ.`
          : `Đã phê duyệt yêu cầu cho “${req.documentTitle}”. Tài liệu đang xử lý và chỉ phục vụ Chatbot sau khi hoàn tất.`;
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: successText,
        type: "success",
      });
      await Promise.all([fetchPendingRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          if (req.requestType === "DELETE") {
            documentService.evictDocumentPreviewCache(req.documentId);
          }
          setReviewTarget(null);
          await reloadAfterConflict();
        } else if (err.status === 403) {
          setDecisionError(
            "Bạn không có quyền quản trị viên để phê duyệt yêu cầu."
          );
        } else if (err.status === 404) {
          setDecisionError("Không tìm thấy yêu cầu xét duyệt.");
        } else {
          setDecisionError(err.message || "Phê duyệt yêu cầu thất bại.");
        }
      } else {
        setDecisionError("Đã xảy ra lỗi khi phê duyệt yêu cầu.");
      }
    } finally {
      submittingDecisionRef.current = false;
      setSubmittingAction(null);
    }
  };

  const handleRejectRequest = async (
    req: DocumentRagRequestResponse,
    reason: string
  ) => {
    if (submittingDecisionRef.current || req.status !== "PENDING") return;

    const cleanReason = reason.trim();
    if (!cleanReason) {
      setDecisionError("Vui lòng nhập lý do từ chối.");
      return;
    }

    submittingDecisionRef.current = true;
    setSubmittingAction("REJECT");
    setDecisionError(null);
    reloadSeqRef.current += 1;
    setBannerMessage(null);

    try {
      await documentService.rejectRequest(req.id, cleanReason);
      setReviewTarget(null);
      reloadSeqRef.current += 1;
      setBannerMessage({
        text: `Đã từ chối yêu cầu cho tài liệu “${req.documentTitle}”.`,
        type: "success",
      });
      await Promise.all([fetchPendingRequests(), fetchDocuments()]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setReviewTarget(null);
          await reloadAfterConflict();
        } else if (err.status === 400) {
          setDecisionError("Lý do từ chối không được để trống.");
        } else if (err.status === 403) {
          setDecisionError(
            "Bạn không có quyền quản trị viên để từ chối yêu cầu."
          );
        } else if (err.status === 404) {
          setDecisionError("Không tìm thấy yêu cầu xét duyệt.");
        } else {
          setDecisionError(
            err.message || "Từ chối yêu cầu thất bại. Vui lòng thử lại."
          );
        }
      } else {
        setDecisionError("Đã xảy ra lỗi khi từ chối yêu cầu.");
      }
    } finally {
      submittingDecisionRef.current = false;
      setSubmittingAction(null);
    }
  };

  const renderPendingDocMeta = (doc?: DocumentItem) => {
    if (doc) {
      return (
        <p
          className="mt-0.5 truncate text-[12px] text-[#64748B]"
          title={doc.originalFilename}
        >
          <span className="font-mono text-[11.5px] text-[#475569]">
            {doc.originalFilename}
          </span>{" "}
          <span className="whitespace-nowrap tabular-nums">
            · {formatFileSizeCompact(doc.sizeBytes)} ·{" "}
            {doc.allowDownload ? "Cho phép tải" : "Hạn chế tải"}
          </span>
        </p>
      );
    }
    if (isDocumentsLoading) {
      return (
        <p className="mt-0.5 text-[12px] text-[#64748B]">
          Đang tải thông tin tệp…
        </p>
      );
    }
    return (
      <p className="mt-0.5 text-[12px] text-[#B91C1C]">Chưa có thông tin tệp</p>
    );
  };

  const resetAllViewFilters = () => {
    workspace.resetAllFilters();
    setStageFilter("ALL");
    setExtraFilters(DEFAULT_DOCUMENT_EXTRA_FILTERS);
  };

  const activeReviewRequest =
    reviewTarget?.type === "REQUEST"
      ? requests.find((r) => r.id === reviewTarget.request.id) ??
        reviewTarget.request
      : null;

  const activeReviewDocumentId =
    reviewTarget?.type === "REQUEST"
      ? reviewTarget.request.documentId
      : reviewTarget?.type === "DOCUMENT"
        ? reviewTarget.documentId
        : null;

  const activeReviewDocument = activeReviewDocumentId
    ? documentMap.get(activeReviewDocumentId) ?? null
    : null;

  const isLegacyUpdateRequestReview = Boolean(
    reviewTarget?.type === "REQUEST" &&
      activeReviewRequest &&
      activeReviewRequest.requestType === "UPDATE"
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Hàng 1: Tiêu đề + Làm mới (icon-only) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={openSidebar}
            aria-label="Mở thanh điều hướng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9] md:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="truncate font-display text-[18px] font-bold tracking-[-0.015em] text-[#0F172A] sm:text-[20px]">
            Kho tài liệu
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing || isDocumentsLoading || isRequestsLoading}
            onClick={() => void handleRefresh()}
            title="Làm mới danh sách"
            aria-label="Làm mới danh sách"
            className={DOC_BTN_ICON_ONLY}
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "motion-safe:animate-spin text-[#0E4DA4]" : ""}`}
              aria-hidden="true"
            />
          </button>
          <DocumentNotifications />
        </div>
      </header>

      {/* Hàng 2: Tabs */}
      <div className="flex h-11 shrink-0 items-stretch gap-1 border-b border-[#E2E8F0] px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab("REPOSITORY")}
          className={`relative inline-flex items-center gap-1.5 px-3 text-[13.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
            activeTab === "REPOSITORY"
              ? "text-[#0E4DA4]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <span>Tài liệu</span>
          <span className="text-[12px] font-medium tabular-nums text-[#64748B]">
            ({documents.length})
          </span>
          {activeTab === "REPOSITORY" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("PENDING_REQUESTS")}
          className={`relative inline-flex items-center gap-1.5 px-3 text-[13.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
            activeTab === "PENDING_REQUESTS"
              ? "text-[#0E4DA4]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <span>Chờ xét duyệt</span>
          <span
            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] px-1.5 text-[11.5px] font-semibold tabular-nums ${
              requests.length > 0
                ? "bg-[#EFF6FF] text-[#0E4DA4]"
                : "bg-[#F1F5F9] text-[#64748B]"
            }`}
          >
            {requests.length}
          </span>
          {activeTab === "PENDING_REQUESTS" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E4DA4]"
            />
          )}
        </button>
      </div>

      {/* Hàng 3: Toolbar tìm kiếm & lọc cố định (khi ở tab Tài liệu) */}
      {activeTab === "REPOSITORY" && (
        <div className="shrink-0 border-b border-[#E2E8F0] bg-white px-4 py-2.5 sm:px-6">
          <DocumentOrganizationControls
            stageFilter={stageFilter}
            onSelectStageFilter={setStageFilter}
            extraFilters={extraFilters}
            onChangeExtraFilters={setExtraFilters}
            onResetAllViewFilters={resetAllViewFilters}
            documentsForStageCounts={documentsAfterExtraFilters}
            visibleDocumentCount={visibleDocumentIds.length}
            availableUploaders={availableUploaders}
            showUploaderFilter={availableUploaders.length > 0}
          />
        </div>
      )}

      {/* Nội dung cuộn */}
      <div
        ref={mainScrollRef}
        className="doc-thin-scrollbar min-h-0 flex-1 overflow-y-auto bg-white"
      >
        {bannerMessage && (
          <div className="px-4 pt-3 sm:px-6">
            <div
              role={bannerMessage.type === "error" ? "alert" : "status"}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3.5 py-2 text-[13px] ${
                bannerMessage.type === "success"
                  ? "border-[#BBF7D0] bg-[#ECFDF5] text-[#047857]"
                  : bannerMessage.type === "info"
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                    : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {bannerMessage.loading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : bannerMessage.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span className="font-medium [overflow-wrap:anywhere]">
                  {bannerMessage.text}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {bannerMessage.retryConflict && (
                  <button
                    type="button"
                    onClick={() => void reloadAfterConflict()}
                    className="font-semibold underline cursor-pointer"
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
                  className="rounded p-1 text-current/70 hover:text-current cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "REPOSITORY" ? (
          <>
            <DocumentFolderBreadcrumb rootLabel="Kho tài liệu" />
            {isDocumentsLoading ? (
              <DocumentTableSkeleton role="ADMIN" label="Đang tải kho tài liệu…" />
            ) : documentsError ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_ERROR_STATE_CARD}>
                  <p>{documentsError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchDocuments()}
                    className="mt-2 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_EMPTY_STATE_CARD}>
                  {documents.length === 0 ? (
                    "Kho tài liệu hiện đang trống."
                  ) : workspace.activeFolder &&
                    stageFilter === "ALL" &&
                    !workspace.query.trim() &&
                    extraFilters.format === "ALL" &&
                    extraFilters.download === "ALL" &&
                    !extraFilters.uploader ? (
                    <>
                      <p>Thư mục “{workspace.activeFolder.name}” chưa có tài liệu.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xem tất cả tài liệu
                      </button>
                    </>
                  ) : workspace.query.trim() ? (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với từ khóa “{workspace.query.trim()}”.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xóa tìm kiếm
                      </button>
                    </>
                  ) : (
                    <>
                      <p>Không tìm thấy tài liệu phù hợp với điều kiện lọc hiện tại.</p>
                      <button
                        type="button"
                        className="mt-2 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
                        onClick={resetAllViewFilters}
                      >
                        Xóa bộ lọc
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <>
                <DocumentMobileSelectionBar
                  visibleIds={visibleDocumentIds}
                  selectedCount={selectedDocumentIds.length}
                />

                {/* Mobile list (< @4xl) */}
                <div
                  className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white @4xl:hidden"
                >
                  {filteredDocuments.map((doc) => {
                    const hasDuplicateTitle = duplicateTitles.has(
                      doc.title.trim().toLowerCase()
                    );
                    const hasFolders = workspace.foldersByDocId.has(doc.documentId);
                    const isFailed =
                      doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED";
                    const pendingReq = pendingRequestByDocId.get(doc.documentId);
                    const isSelected = workspace.selected.has(doc.documentId);

                    return (
                      <div
                        key={doc.documentId}
                        className={`px-4 py-3 space-y-1.5 transition-colors duration-150 ${
                          isSelected ? "bg-[#EFF6FF]/75" : "bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="pt-0.5">
                            <DocumentRowSelectSlot doc={doc} variant="mobile" />
                          </div>
                          <button
                            type="button"
                            onClick={() => setQuickInfoDocId(doc.documentId)}
                            className="line-clamp-2 min-w-0 flex-1 self-start text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] [overflow-wrap:anywhere] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                          >
                            {doc.title}
                          </button>
                          <div className="-mr-1.5 -mt-1 shrink-0">
                            <AdminDocumentRowMenu
                              doc={doc}
                              pendingReq={pendingReq}
                              isRetrying={isRetrying}
                              onQuickInfo={() => setQuickInfoDocId(doc.documentId)}
                              onOpenContent={() => handleOpenDocumentView(doc)}
                              onDownload={() => void handleDownloadDocument(doc)}
                              onOpenFolder={(triggerEl) =>
                                setRowFolderTarget({
                                  doc,
                                  anchorEl: triggerEl ?? null,
                                })
                              }
                              onOpenReview={() =>
                                pendingReq && handleOpenRequestReview(pendingReq)
                              }
                              onRetryRag={() => void handleRetryRag(doc)}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-9 text-[12.5px] leading-[18px] text-[#64748B]">
                          <span className="font-medium text-[#475569]">
                            {isPdfDocument(doc.originalFilename, doc.mimeType)
                              ? "PDF"
                              : "DOCX"}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">{formatFileSizeCompact(doc.sizeBytes)}</span>
                          {hasFolders && (
                            <>
                              <span>·</span>
                              <DocumentFolderBadges docId={doc.documentId} maxVisible={1} inline />
                            </>
                          )}
                          {doc.uploadedByName && (
                            <>
                              <span>·</span>
                              <span className="truncate max-w-[130px]">{doc.uploadedByName}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="tabular-nums">{formatDateVi(doc.createdAt)}</span>
                          {!doc.allowDownload && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 text-[#475569]">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Hạn chế tải
                              </span>
                            </>
                          )}
                        </div>

                        {hasDuplicateTitle && (
                          <p className="truncate pl-9 font-mono text-[11.5px] text-[#64748B]" title={doc.originalFilename}>
                            {formatDistinguishingFilename(doc.originalFilename, 38)}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pl-9 pt-0.5">
                          <DocumentUnifiedStatusBadge
                            lifecycleStatus={doc.lifecycleStatus}
                            ragStatus={doc.ragStatus}
                          />
                          {isFailed && (
                            <button
                              type="button"
                              disabled={isRetrying}
                              onClick={() => void handleRetryRag(doc)}
                              className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-2.5 text-[12.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" aria-hidden="true" />
                              <span>Xử lý lại</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= @4xl) — tràn biên phẳng, đầu cột bám sticky top-0 */}
                <div
                  className={`hidden @4xl:block ${
                    selectedDocumentIds.length > 0 ? "pb-24" : ""
                  }`}
                >
                  <table className="w-full table-fixed border-b border-[#E2E8F0] text-left text-[13.5px]">
                    <thead className={DOC_TABLE_HEAD}>
                      <tr>
                        <th className={`${DOC_TABLE_HEAD_CELL} pl-6`}>
                          <DocumentTableSelectionHeader
                            visibleIds={visibleDocumentIds}
                            selectedCount={selectedDocumentIds.length}
                          />
                        </th>
                        <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Trạng thái
                        </th>
                        <th className={`w-[152px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Người tải
                        </th>
                        <th className={`w-[104px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Ngày tạo
                        </th>
                        <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} pr-6 text-right whitespace-nowrap`}>
                          <span className="sr-only">Thao tác</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className={DOC_TABLE_BODY}>
                      {filteredDocuments.map((doc) => {
                        const hasDuplicateTitle = duplicateTitles.has(
                          doc.title.trim().toLowerCase()
                        );
                        const hasFolders = workspace.foldersByDocId.has(
                          doc.documentId
                        );
                        const isFailed =
                          doc.lifecycleStatus === "DRAFT" &&
                          doc.ragStatus === "FAILED";
                        const pendingReq = pendingRequestByDocId.get(doc.documentId);
                        const isSelected = workspace.selected.has(doc.documentId);

                        return (
                          <tr
                            key={doc.documentId}
                            className={isSelected ? DOC_TABLE_ROW_SELECTED : DOC_TABLE_ROW}
                          >
                            <td className={`${DOC_TABLE_CELL} h-[64px] min-w-0 pl-6 align-middle`}>
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="pt-0.5">
                                  <DocumentRowSelectSlot doc={doc} variant="desktop" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    title={doc.title}
                                    onClick={() => setQuickInfoDocId(doc.documentId)}
                                    className="block max-w-full truncate text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                                  >
                                    {doc.title}
                                  </button>
                                  <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-[18px] text-[#64748B]">
                                    <span className="shrink-0 font-medium text-[#475569]">
                                      {isPdfDocument(doc.originalFilename, doc.mimeType)
                                        ? "PDF"
                                        : "DOCX"}
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap tabular-nums">
                                      {formatFileSizeCompact(doc.sizeBytes)}
                                    </span>
                                    {hasFolders && (
                                      <>
                                        <DocumentFolderBadges
                                          docId={doc.documentId}
                                          maxVisible={1}
                                          inline
                                        />
                                      </>
                                    )}
                                    {hasDuplicateTitle && (
                                      <>
                                        <span
                                          title={doc.originalFilename}
                                          className="min-w-0 max-w-full truncate font-mono text-[11.5px] text-[#64748B]"
                                        >
                                          {formatDistinguishingFilename(doc.originalFilename, 30)}
                                        </span>
                                      </>
                                    )}
                                    {!doc.allowDownload && (
                                      <>
                                        <span
                                          title="Hạn chế tải tệp gốc"
                                          aria-label="Hạn chế tải tệp gốc"
                                          className="inline-flex shrink-0 items-center text-[#64748B]"
                                        >
                                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className={`${DOC_TABLE_CELL} align-middle whitespace-nowrap`}>
                              <DocumentUnifiedStatusBadge
                                lifecycleStatus={doc.lifecycleStatus}
                                ragStatus={doc.ragStatus}
                              />
                            </td>

                            <td
                              title={doc.uploadedByEmail ?? undefined}
                              className={`${DOC_TABLE_CELL} align-middle text-[13px] text-[#475569] truncate`}
                            >
                              {doc.uploadedByName || "—"}
                            </td>

                            <td className={`${DOC_TABLE_CELL} align-middle text-[12.5px] text-[#64748B] tabular-nums whitespace-nowrap`}>
                              {formatDateVi(doc.createdAt)}
                            </td>

                            <td className={`${DOC_TABLE_CELL} pr-6 align-middle text-right whitespace-nowrap`}>
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {isFailed && (
                                  <button
                                    type="button"
                                    disabled={isRetrying}
                                    onClick={() => void handleRetryRag(doc)}
                                    className={DOC_BTN_ROW_ACTION_DANGER}
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Xử lý lại</span>
                                  </button>
                                )}
                                <AdminDocumentRowMenu
                                  doc={doc}
                                  pendingReq={pendingReq}
                                  isRetrying={isRetrying}
                                  onQuickInfo={() => setQuickInfoDocId(doc.documentId)}
                                  onOpenContent={() => handleOpenDocumentView(doc)}
                                  onDownload={() => void handleDownloadDocument(doc)}
                                  onOpenFolder={(triggerEl) =>
                                    setRowFolderTarget({
                                      doc,
                                      anchorEl: triggerEl ?? null,
                                    })
                                  }
                                  onOpenReview={() =>
                                    pendingReq && handleOpenRequestReview(pendingReq)
                                  }
                                  onRetryRag={() => void handleRetryRag(doc)}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <DocumentBulkActionBar selectedIds={selectedDocumentIds} />
              </>
            )}
          </>
        ) : (
          /* Tab 2: Chờ xét duyệt */
          <>
            {documentsError && !isDocumentsLoading && (
              <div className="px-4 pt-3 sm:px-6">
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-[13px] text-[#B91C1C]"
                >
                  <span>
                    Không thể tải thông tin chi tiết tài liệu ({documentsError}).
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchDocuments()}
                    className="font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            )}

            {isRequestsLoading ? (
              <DocumentTableSkeleton role="ADMIN" rows={4} label="Đang tải danh sách yêu cầu chờ duyệt…" />
            ) : requestsError ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_ERROR_STATE_CARD}>
                  <p>{requestsError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchPendingRequests()}
                    className="mt-2 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            ) : requests.length === 0 ? (
              <div className="p-4 sm:p-6">
                <div className={DOC_EMPTY_STATE_CARD}>
                  Không có yêu cầu nào đang chờ xét duyệt.
                </div>
              </div>
            ) : (
              <>
                {/* Mobile list */}
                <div className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white @4xl:hidden">
                  {requests.map((req) => {
                    const doc = documentMap.get(req.documentId);
                    return (
                      <div key={req.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => handleOpenRequestReview(req)}
                              className="text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] [overflow-wrap:anywhere] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                            >
                              {req.documentTitle}
                            </button>
                            {renderPendingDocMeta(doc)}
                          </div>
                          <DocumentRequestTypeBadge type={req.requestType} />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
                          <span>Người gửi: {req.requestedByName}</span>
                          <span className="tabular-nums">{formatDateVi(req.createdAt)}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenRequestReview(req)}
                          className={`${DOC_BTN_ROW_REVIEW_SUBTLE} h-10 w-full text-[13px]`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xem xét</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden @4xl:block">
                  <table className="w-full table-fixed border-b border-[#E2E8F0] text-left text-[13.5px]">
                    <thead className={DOC_TABLE_HEAD}>
                      <tr>
                        <th className={`${DOC_TABLE_HEAD_CELL} pl-6`}>Tài liệu</th>
                        <th className={`w-[142px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Loại yêu cầu
                        </th>
                        <th className={`w-[160px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Người gửi
                        </th>
                        <th className={`w-[110px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                          Ngày gửi
                        </th>
                        <th className={`w-[128px] ${DOC_TABLE_HEAD_CELL} pr-6 text-right whitespace-nowrap`}>
                          Xét duyệt
                        </th>
                      </tr>
                    </thead>
                    <tbody className={DOC_TABLE_BODY}>
                      {requests.map((req) => {
                        const doc = documentMap.get(req.documentId);
                        return (
                          <tr key={req.id} className={DOC_TABLE_ROW}>
                            <td className={`${DOC_TABLE_CELL} h-[64px] min-w-0 pl-6 align-middle`}>
                              <button
                                type="button"
                                onClick={() => handleOpenRequestReview(req)}
                                title={req.documentTitle}
                                className="block max-w-full truncate text-left text-[14px] font-medium leading-[20px] text-[#0F172A] hover:text-[#0E4DA4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px]"
                              >
                                {req.documentTitle}
                              </button>
                              {renderPendingDocMeta(doc)}
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-middle whitespace-nowrap`}>
                              <DocumentRequestTypeBadge type={req.requestType} />
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-middle text-[13px] text-[#475569] truncate`}>
                              {req.requestedByName}
                            </td>
                            <td className={`${DOC_TABLE_CELL} align-middle text-[12.5px] text-[#64748B] tabular-nums whitespace-nowrap`}>
                              {formatDateVi(req.createdAt)}
                            </td>
                            <td className={`${DOC_TABLE_CELL} pr-6 align-middle text-right whitespace-nowrap`}>
                              <button
                                type="button"
                                onClick={() => handleOpenRequestReview(req)}
                                className={DOC_BTN_ROW_REVIEW_SUBTLE}
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Xem xét</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Quick Info Panel bên phải */}
      <DocumentQuickInfoDrawer
        open={Boolean(quickInfoDocument)}
        role="ADMIN"
        document={quickInfoDocument}
        pendingRequest={
          quickInfoDocument
            ? pendingRequestByDocId.get(quickInfoDocument.documentId) ?? null
            : null
        }
        canOpenFullContent={
          quickInfoDocument ? quickInfoDocument.lifecycleStatus !== "ARCHIVED" : false
        }
        canRetryRag={
          quickInfoDocument
            ? quickInfoDocument.lifecycleStatus === "DRAFT" &&
              quickInfoDocument.ragStatus === "FAILED"
            : false
        }
        isRetryingRag={isRetrying}
        onClose={() => setQuickInfoDocId(null)}
        onOpenFullContent={() => {
          if (quickInfoDocument) {
            handleOpenDocumentView(quickInfoDocument);
          }
        }}
        onOpenPendingReview={() => {
          if (quickInfoDocument) {
            const req = pendingRequestByDocId.get(quickInfoDocument.documentId);
            if (req) handleOpenRequestReview(req);
          }
        }}
        onRetryRag={() => {
          if (quickInfoDocument) {
            void handleRetryRag(quickInfoDocument);
          }
        }}
      />

      {/* Row folder assignment popover / bottom sheet */}
      {rowFolderTarget && (
        <FolderAssignSheet
          doc={rowFolderTarget.doc}
          open={true}
          anchorEl={rowFolderTarget.anchorEl}
          onClose={() => setRowFolderTarget(null)}
        />
      )}

      {/* Chế độ xét duyệt toàn màn hình (ADD / DELETE / Xem nội dung) */}
      <DocumentReviewModal
        open={reviewTarget !== null && !isLegacyUpdateRequestReview}
        request={activeReviewRequest}
        document={activeReviewDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        onClose={() => {
          setReviewTarget(null);
          setDecisionError(null);
        }}
        onApprove={handleApproveRequest}
        onReject={handleRejectRequest}
        onReviewConflict={handleReviewConflict}
        submittingAction={submittingAction}
        decisionError={decisionError}
        onClearDecisionError={() => setDecisionError(null)}
      />

      {/* Modal cho yêu cầu UPDATE cũ nếu tồn tại trong DB */}
      <DocumentChangeReviewModal
        open={isLegacyUpdateRequestReview}
        request={activeReviewRequest}
        document={activeReviewDocument}
        isDocumentLoading={isDocumentsLoading}
        documentLoadError={documentsError}
        onRetryLoadDocument={() => void fetchDocuments()}
        onClose={() => {
          setReviewTarget(null);
          setDecisionError(null);
        }}
        onApprove={handleApproveRequest}
        onReject={handleRejectRequest}
        onOpenDocumentPreview={
          activeReviewDocument && activeReviewDocument.lifecycleStatus !== "ARCHIVED"
            ? () => handleOpenDocumentView(activeReviewDocument)
            : undefined
        }
        submittingAction={submittingAction}
        decisionError={decisionError}
        onClearDecisionError={() => setDecisionError(null)}
      />
    </div>
  );
}

interface AdminDocumentRowMenuProps {
  doc: DocumentItem;
  pendingReq?: DocumentRagRequestResponse;
  isRetrying: boolean;
  onQuickInfo: () => void;
  onOpenContent: () => void;
  onDownload: () => void;
  onOpenFolder: (triggerEl?: HTMLElement | null) => void;
  onOpenReview: () => void;
  onRetryRag: () => void;
}

function AdminDocumentRowMenu({
  doc,
  pendingReq,
  isRetrying,
  onQuickInfo,
  onOpenContent,
  onDownload,
  onOpenFolder,
  onOpenReview,
  onRetryRag,
}: AdminDocumentRowMenuProps) {
  const items: DocumentRowActionItem[] = [
    {
      id: "info",
      label: "Xem thông tin nhanh",
      icon: <Eye className="h-4 w-4" />,
      onSelect: onQuickInfo,
    },
  ];

  if (doc.lifecycleStatus !== "ARCHIVED") {
    items.push({
      id: "view-content",
      label: "Xem nội dung đầy đủ",
      icon: <Eye className="h-4 w-4" />,
      onSelect: onOpenContent,
    });
  }

  if (doc.allowDownload && doc.lifecycleStatus !== "ARCHIVED") {
    items.push({
      id: "download",
      label: "Tải tệp gốc",
      icon: <Download className="h-4 w-4" />,
      onSelect: onDownload,
    });
  }

  items.push({
    id: "folder",
    label: "Xếp vào thư mục",
    icon: <FolderPlus className="h-4 w-4" />,
    onSelect: (triggerEl) => onOpenFolder(triggerEl),
  });

  if (pendingReq) {
    items.push({
      id: "review-req",
      label: "Xem xét yêu cầu đang chờ",
      icon: <Eye className="h-4 w-4" />,
      separatorBefore: true,
      onSelect: onOpenReview,
    });
  }

  if (doc.lifecycleStatus === "DRAFT" && doc.ragStatus === "FAILED") {
    items.push({
      id: "retry-rag",
      label: "Xử lý lại",
      icon: <RefreshCw className="h-4 w-4" />,
      separatorBefore: true,
      disabled: isRetrying,
      onSelect: onRetryRag,
    });
  }

  return <DocumentRowActionsMenu documentTitle={doc.title} items={items} />;
}
