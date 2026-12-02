import { Fragment, useMemo } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Folder,
  Layers,
  Search,
  Upload,
  X,
} from "@/components/icons/hugeicons";
import { useAppLayout } from "@/layouts/AppLayout";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import type { DocumentStageFilter } from "@/components/documents/DocumentPipelineBar";
import type { DocumentSmartView } from "@/components/documents/documentOrganization";
import { DOC_SEARCH_INPUT } from "@/components/documents/documentTableStyles";

const SMART_VIEW_LABELS: Record<DocumentSmartView, string> = {
  ALL: "Tất cả tài liệu",
  MY_UPLOADS: "Tôi tải lên",
  NEEDS_ATTENTION: "Cần xử lý",
  UNFILED: "Chưa xếp thư mục",
  RAG_FAILED: "Lỗi nạp RAG",
};

const STAGE_FILTER_LABELS: Record<Exclude<DocumentStageFilter, "ALL">, string> = {
  DRAFT_NOT_INDEXED: "Bản nháp",
  DRAFT_PROCESSING: "Đang nạp RAG",
  DRAFT_FAILED: "Lỗi RAG",
  ACTIVE_READY: "Đang hoạt động",
  ARCHIVED_DISABLED: "Ngừng dùng",
};

export function DocumentOrganizationControls({
  stageFilter = "ALL",
  onResetStageFilter,
}: {
  stageFilter?: DocumentStageFilter;
  onResetStageFilter?: () => void;
}) {
  const { isSidebarOpen, openSidebar } = useAppLayout();
  const {
    activeFolder,
    activeFolderPath,
    smartView,
    query,
    saving,
    error,
    notice,
    setQuery,
    selectAllDocuments,
    selectFolderScope,
    resetAllFilters,
    reloadFolders,
    clearNotice,
  } = useDocumentWorkspace();

  const activeScopeSummary = useMemo(() => {
    if (activeFolder) {
      return { label: activeFolder.name, Icon: Folder };
    }
    if (smartView !== "ALL") {
      const Icon =
        smartView === "MY_UPLOADS"
          ? Upload
          : smartView === "UNFILED"
            ? Folder
            : AlertCircle;
      return { label: SMART_VIEW_LABELS[smartView], Icon };
    }
    return { label: "Tất cả tài liệu", Icon: Layers };
  }, [activeFolder, smartView]);

  const hasBreadcrumbOrFilters =
    Boolean(activeFolder) ||
    smartView !== "ALL" ||
    Boolean(query.trim()) ||
    stageFilter !== "ALL";

  const ScopeIcon = activeScopeSummary.Icon;

  return (
    <div className="space-y-2.5">
      {/* Thanh tìm kiếm & nút mở Sidebar trên mobile */}
      <div className="flex flex-wrap items-center gap-2">
        {!isSidebarOpen && (
          <button
            type="button"
            onClick={openSidebar}
            className="inline-flex h-10 max-w-full items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-white px-3 text-[13px] font-medium text-[var(--ink-950)] hover:bg-[var(--surface-subtle)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <ScopeIcon className="h-4 w-4 shrink-0 text-[var(--cobalt-start)]" aria-hidden="true" />
            <span className="max-w-[180px] truncate">{activeScopeSummary.label}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" aria-hidden="true" />
          </button>
        )}

        <div className="relative min-w-0 flex-1 basis-56">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-subtle)]"
          />
          <input
            type="search"
            aria-label="Tìm tài liệu"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm theo tên hoặc số hiệu văn bản…"
            className={`${DOC_SEARCH_INPUT} pr-8`}
          />
          {query && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--ink-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Đường dẫn nhiều cấp (Breadcrumb) & các bộ lọc đang bật */}
      {hasBreadcrumbOrFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-card-flat)] bg-[var(--surface-subtle)] px-3 py-2 text-[12.5px]">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={selectAllDocuments}
              className="font-medium text-[var(--ink-muted-hero)] hover:text-[var(--cobalt-start)] hover:underline cursor-pointer"
            >
              Kho tài liệu
            </button>

            {activeFolder ? (
              activeFolderPath.map((segment, idx) => {
                const isLast = idx === activeFolderPath.length - 1;
                return (
                  <Fragment key={segment.id}>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" aria-hidden="true" />
                    {isLast ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-950)]">
                        <Folder className="h-3.5 w-3.5 text-[var(--cobalt-start)]" aria-hidden="true" />
                        <span className="max-w-[200px] truncate" title={segment.name}>
                          {segment.name}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        title={segment.name}
                        onClick={() => selectFolderScope(segment.id)}
                        className="max-w-[160px] truncate font-medium text-[var(--ink-muted-hero)] hover:text-[var(--cobalt-start)] hover:underline cursor-pointer"
                      >
                        {segment.name}
                      </button>
                    )}
                  </Fragment>
                );
              })
            ) : smartView !== "ALL" ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" aria-hidden="true" />
                <span className="font-semibold text-[var(--ink-950)]">
                  {SMART_VIEW_LABELS[smartView]}
                </span>
              </>
            ) : null}

            {stageFilter !== "ALL" && onResetStageFilter && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-[#C7D7F2] bg-white px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-950)]">
                <span>Trạng thái: {STAGE_FILTER_LABELS[stageFilter]}</span>
                <button
                  type="button"
                  aria-label="Bỏ lọc trạng thái"
                  onClick={onResetStageFilter}
                  className="rounded-full p-0.5 text-[var(--ink-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {query.trim() && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-[#C7D7F2] bg-white px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-950)]">
                <span className="max-w-[160px] truncate">Từ khóa: “{query.trim()}”</span>
                <button
                  type="button"
                  aria-label="Xóa từ khóa"
                  onClick={() => setQuery("")}
                  className="rounded-full p-0.5 text-[var(--ink-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-950)] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                resetAllFilters();
                onResetStageFilter?.();
              }}
              className="ml-1 font-medium text-[var(--cobalt-start)] hover:underline cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--status-error-fg)]" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={reloadFolders}
            className="font-semibold underline cursor-pointer"
            disabled={saving}
          >
            Tải lại thư mục
          </button>
        </p>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[#D4E1F4] bg-[#F5F8FD] px-3 py-2 text-[13px] text-[var(--ink-950)]">
          <span role="status">{notice}</span>
          <button
            type="button"
            aria-label="Đóng thông báo thư mục"
            onClick={clearNotice}
            className="rounded p-0.5 text-[var(--ink-subtle)] hover:bg-[#E7EFFB] hover:text-[var(--ink-950)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
