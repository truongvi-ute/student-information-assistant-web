import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Filter,
  Folder,
  Layers,
  Search,
  Upload,
  X,
} from "@/components/icons/hugeicons";
import { useAppLayout } from "@/layouts/AppLayout";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import {
  PIPELINE_STAGES,
  STAGE_FILTER_LABELS,
  countDocumentsByStage,
  type DocumentStageFilter,
} from "@/components/documents/DocumentPipelineBar";
import type { DocumentSmartView } from "@/components/documents/documentOrganization";
import {
  countActiveExtraFilters,
  type DocumentDownloadFilter,
  type DocumentExtraFilters,
  type DocumentSortOrder,
} from "@/components/documents/documentFilters";
import { DocumentBottomSheet } from "@/components/documents/DocumentBottomSheet";
import { DOC_BTN_COMPACT_PRIMARY, DOC_SEARCH_INPUT } from "@/components/documents/documentTableStyles";

const SMART_VIEW_LABELS: Record<DocumentSmartView, string> = {
  ALL: "Tất cả tài liệu",
  MY_UPLOADS: "Tôi tải lên",
  NEEDS_ATTENTION: "Cần xử lý",
  UNFILED: "Chưa xếp thư mục",
  RAG_FAILED: "Lỗi xử lý",
};

const DOWNLOAD_LABELS: Record<DocumentDownloadFilter, string> = {
  ALL: "Tất cả quyền tải",
  ALLOWED: "Cho phép tải",
  RESTRICTED: "Hạn chế tải",
};

const SORT_LABELS: Record<DocumentSortOrder, string> = {
  NEWEST: "Mới nhất trước",
  OLDEST: "Cũ nhất trước",
  TITLE_ASC: "Tên A → Z",
};

interface DocumentOrganizationControlsProps {
  stageFilter: DocumentStageFilter;
  onSelectStageFilter: (filter: DocumentStageFilter) => void;
  extraFilters: DocumentExtraFilters;
  onChangeExtraFilters: (next: DocumentExtraFilters) => void;
  onResetAllViewFilters: () => void;
  documentsForStageCounts: import("@/types/document").DocumentItem[];
  visibleDocumentCount?: number;
  availableUploaders?: Array<{ key: string; label: string }>;
  showUploaderFilter?: boolean;
}

export function DocumentOrganizationControls({
  stageFilter,
  onSelectStageFilter,
  extraFilters,
  onChangeExtraFilters,
  onResetAllViewFilters,
  documentsForStageCounts,
  visibleDocumentCount,
  availableUploaders = [],
  showUploaderFilter = false,
}: DocumentOrganizationControlsProps) {
  const { isSidebarOpen, openSidebar } = useAppLayout();
  const {
    activeFolder,
    activeFolderPath,
    smartView,
    query,
    isSelectionMode,
    saving,
    error,
    notice,
    setQuery,
    selectAllDocuments,
    enterSelectionMode,
    exitSelectionMode,
    reloadFolders,
    clearNotice,
  } = useDocumentWorkspace();

  const effectiveVisibleCount =
    visibleDocumentCount ?? documentsForStageCounts.length;

  const [statusOpen, setStatusOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const statusBtnRef = useRef<HTMLButtonElement>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const mobileFilterBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleGlobalSearchShortcut = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (window.document.querySelector('[role="dialog"]')) {
        return;
      }
      if (searchInputRef.current) {
        event.preventDefault();
        searchInputRef.current.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalSearchShortcut);
    return () => window.removeEventListener("keydown", handleGlobalSearchShortcut);
  }, []);

  const stageCounts = useMemo(
    () => countDocumentsByStage(documentsForStageCounts),
    [documentsForStageCounts]
  );

  const extraFilterCount = countActiveExtraFilters(extraFilters);
  const mobileActiveFilterCount = extraFilterCount + (stageFilter !== "ALL" ? 1 : 0);

  const activeScopeSummary = useMemo(() => {
    if (activeFolder) {
      return {
        label:
          activeFolderPath.length > 1
            ? `${activeFolderPath[0].name} / … / ${activeFolder.name}`
            : activeFolder.name,
        Icon: Folder,
      };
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
  }, [activeFolder, activeFolderPath, smartView]);

  const activeUploaderLabel = useMemo(() => {
    if (!extraFilters.uploader) return "";
    return availableUploaders.find((u) => u.key === extraFilters.uploader)?.label ?? "";
  }, [availableUploaders, extraFilters.uploader]);

  const hasActiveFilters =
    stageFilter !== "ALL" ||
    Boolean(query.trim()) ||
    extraFilterCount > 0;

  // Breadcrumb thư mục đặt riêng ngay trên bảng; thanh chip chỉ hiện khi có lọc/tìm kiếm hoặc Smart View
  const hasScopeBanner = hasActiveFilters || smartView !== "ALL";

  const ScopeIcon = activeScopeSummary.Icon;

  return (
    <div className="space-y-2">
      {/* Hàng 3: Tìm kiếm (trái, bề rộng hợp lý) + Trạng thái + Bộ lọc + Chọn (phải) */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="relative min-w-0 flex-1 sm:max-w-[400px] lg:max-w-[440px]">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
          />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Tìm tài liệu theo tên tài liệu hoặc tên tệp"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm tài liệu…"
            className={`${DOC_SEARCH_INPUT} pr-10`}
          />
          {query ? (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-sans text-[11px] font-medium text-[#94A3B8] lg:inline-flex"
            >
              /
            </kbd>
          )}
        </div>

        {/* Desktop controls */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <button
            ref={statusBtnRef}
            type="button"
            aria-expanded={statusOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setFilterOpen(false);
              setStatusOpen((prev) => !prev);
            }}
            className={`inline-flex h-9 items-center gap-2 rounded-[6px] border px-3 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              stageFilter !== "ALL"
                ? "border-[#0E4DA4]/40 bg-[#EFF6FF] text-[#0E4DA4]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
            }`}
          >
            <span>
              {stageFilter === "ALL"
                ? "Trạng thái"
                : `Trạng thái: ${STAGE_FILTER_LABELS[stageFilter]}`}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </button>

          <button
            ref={filterBtnRef}
            type="button"
            aria-expanded={filterOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setStatusOpen(false);
              setFilterOpen((prev) => !prev);
            }}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              extraFilterCount > 0
                ? "border-[#0E4DA4]/40 bg-[#EFF6FF] text-[#0E4DA4]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
            }`}
          >
            <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Bộ lọc</span>
            {extraFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0E4DA4] px-1 text-[10.5px] font-semibold text-white tabular-nums">
                {extraFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!isSelectionMode && effectiveVisibleCount === 0}
            aria-pressed={isSelectionMode}
            onClick={() => {
              setStatusOpen(false);
              setFilterOpen(false);
              if (isSelectionMode) {
                exitSelectionMode();
              } else {
                enterSelectionMode();
              }
            }}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              isSelectionMode
                ? "border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0]/75"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
            }`}
          >
            {isSelectionMode ? (
              <>
                <X className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
                <span>Hủy chọn</span>
              </>
            ) : (
              <>
                <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>Chọn</span>
              </>
            )}
          </button>
        </div>

        {/* Mobile combined filter button & selection mode toggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
          <button
            ref={mobileFilterBtnRef}
            type="button"
            aria-expanded={mobileFilterOpen}
            aria-haspopup="dialog"
            onClick={() => setMobileFilterOpen(true)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border px-2.5 text-[13px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              mobileActiveFilterCount > 0
                ? "border-[#0E4DA4]/40 bg-[#EFF6FF] text-[#0E4DA4]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
            }`}
          >
            <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Lọc</span>
            {mobileActiveFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0E4DA4] px-1 text-[10.5px] font-semibold text-white tabular-nums">
                {mobileActiveFilterCount}
              </span>
            )}
          </button>

          {!isSelectionMode && (
            <button
              type="button"
              disabled={effectiveVisibleCount === 0}
              onClick={enterSelectionMode}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
              <span>Chọn</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile folder / scope switcher row when sidebar is hidden */}
      {!isSidebarOpen && !isSelectionMode && (
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={openSidebar}
            className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ScopeIcon className="h-4 w-4 shrink-0 text-[#0E4DA4]" aria-hidden="true" />
              <span className="truncate">{activeScopeSummary.label}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Active filter / smart-view chips bar */}
      {hasScopeBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12.5px]">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {!activeFolder && smartView !== "ALL" && (
              <div className="flex min-w-0 flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={selectAllDocuments}
                  className="font-medium text-[#64748B] hover:text-[#0E4DA4] hover:underline cursor-pointer"
                >
                  Tất cả
                </button>
                <ChevronRight className="h-3 w-3 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                <span className="font-semibold text-[#0F172A]">
                  {SMART_VIEW_LABELS[smartView]}
                </span>
              </div>
            )}

            {stageFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span>Trạng thái: {STAGE_FILTER_LABELS[stageFilter]}</span>
                <button
                  type="button"
                  aria-label="Bỏ lọc trạng thái"
                  onClick={() => onSelectStageFilter("ALL")}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {extraFilters.format !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span>Định dạng: {extraFilters.format}</span>
                <button
                  type="button"
                  aria-label="Bỏ lọc định dạng"
                  onClick={() => onChangeExtraFilters({ ...extraFilters, format: "ALL" })}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {extraFilters.download !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span>{DOWNLOAD_LABELS[extraFilters.download]}</span>
                <button
                  type="button"
                  aria-label="Bỏ lọc quyền tải"
                  onClick={() => onChangeExtraFilters({ ...extraFilters, download: "ALL" })}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {activeUploaderLabel && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span className="max-w-[160px] truncate">Người tải: {activeUploaderLabel}</span>
                <button
                  type="button"
                  aria-label="Bỏ lọc người tải"
                  onClick={() => onChangeExtraFilters({ ...extraFilters, uploader: "" })}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {extraFilters.sort !== "NEWEST" && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span>Sắp xếp: {SORT_LABELS[extraFilters.sort]}</span>
                <button
                  type="button"
                  aria-label="Đặt lại sắp xếp"
                  onClick={() => onChangeExtraFilters({ ...extraFilters, sort: "NEWEST" })}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {query.trim() && (
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#BFDBFE] bg-white px-2 py-0.5 text-[12px] font-medium text-[#0F172A]">
                <span className="max-w-[180px] truncate">Từ khóa: “{query.trim()}”</span>
                <button
                  type="button"
                  aria-label="Xóa từ khóa"
                  onClick={() => setQuery("")}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onResetAllViewFilters}
            className="shrink-0 font-medium text-[#0E4DA4] hover:underline cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}

      {error && (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-[#B91C1C]" role="alert">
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
        <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A]">
          <span role="status">{notice}</span>
          <button
            type="button"
            aria-label="Đóng thông báo thư mục"
            onClick={clearNotice}
            className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Popover Trạng thái (Desktop) */}
      <DocumentBottomSheet
        open={statusOpen}
        anchorRef={statusBtnRef}
        onClose={() => setStatusOpen(false)}
        title="Chọn trạng thái"
        align="right"
        widthClass="w-64"
        ariaLabel="Lọc theo trạng thái tài liệu"
      >
        <div className="space-y-0.5 p-1 text-[13px]">
          {PIPELINE_STAGES.map((stage) => {
            const count = stageCounts[stage.id];
            const isSelected = stageFilter === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => {
                  onSelectStageFilter(stage.id);
                  setStatusOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-[5px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                    : "font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${stage.dotClass}`} aria-hidden="true" />
                  <span className="truncate">{stage.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[12px] tabular-nums ${
                      stage.id === "DRAFT_FAILED" && count > 0
                        ? "font-semibold text-[#B91C1C]"
                        : isSelected
                          ? "font-semibold text-[#0E4DA4]"
                          : "text-[#64748B]"
                    }`}
                  >
                    {count}
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#0E4DA4]" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      </DocumentBottomSheet>

      {/* Popover Bộ lọc (Desktop) */}
      <DocumentBottomSheet
        open={filterOpen}
        anchorRef={filterBtnRef}
        onClose={() => setFilterOpen(false)}
        title="Bộ lọc tài liệu"
        align="right"
        widthClass="w-72"
        ariaLabel="Bộ lọc tài liệu"
      >
        <FilterFieldsContent
          extraFilters={extraFilters}
          onChangeExtraFilters={onChangeExtraFilters}
          showUploaderFilter={showUploaderFilter}
          availableUploaders={availableUploaders}
          onReset={() => {
            onResetAllViewFilters();
            setFilterOpen(false);
          }}
          onDone={() => setFilterOpen(false)}
        />
      </DocumentBottomSheet>

      {/* Bottom Sheet Lọc (Mobile) */}
      <DocumentBottomSheet
        open={mobileFilterOpen}
        anchorRef={mobileFilterBtnRef}
        onClose={() => setMobileFilterOpen(false)}
        title="Lọc & Sắp xếp"
        align="right"
        widthClass="w-80"
        ariaLabel="Lọc và sắp xếp tài liệu"
      >
        <div className="space-y-4 p-2 text-[13px]">
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-[#64748B]">Trạng thái</p>
            <div className="space-y-1">
              {PIPELINE_STAGES.map((stage) => {
                const count = stageCounts[stage.id];
                const isSelected = stageFilter === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => onSelectStageFilter(stage.id)}
                    className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-left cursor-pointer ${
                      isSelected
                        ? "border-[#0E4DA4]/40 bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                        : "border-[#E2E8F0] bg-white font-medium text-[#0F172A]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} aria-hidden="true" />
                      <span>{stage.label}</span>
                    </span>
                    <span className="text-[12px] tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <FilterFieldsContent
            extraFilters={extraFilters}
            onChangeExtraFilters={onChangeExtraFilters}
            showUploaderFilter={showUploaderFilter}
            availableUploaders={availableUploaders}
            onReset={() => {
              onResetAllViewFilters();
              setMobileFilterOpen(false);
            }}
            onDone={() => setMobileFilterOpen(false)}
          />
        </div>
      </DocumentBottomSheet>
    </div>
  );
}

function FilterFieldsContent({
  extraFilters,
  onChangeExtraFilters,
  showUploaderFilter,
  availableUploaders,
  onReset,
  onDone,
}: {
  extraFilters: DocumentExtraFilters;
  onChangeExtraFilters: (next: DocumentExtraFilters) => void;
  showUploaderFilter: boolean;
  availableUploaders: Array<{ key: string; label: string }>;
  onReset: () => void;
  onDone: () => void;
}) {
  return (
    <div className="space-y-3.5 p-1 text-[13px]">
      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-[#64748B]">Định dạng tệp</p>
        <div className="grid grid-cols-3 gap-1.5">
          {(["ALL", "PDF", "DOCX"] as const).map((fmt) => {
            const active = extraFilters.format === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => onChangeExtraFilters({ ...extraFilters, format: fmt })}
                className={`h-8 rounded-[5px] border px-2 text-[12.5px] font-medium cursor-pointer ${
                  active
                    ? "border-[#0E4DA4] bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                    : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                {fmt === "ALL" ? "Tất cả" : fmt}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-[#64748B]">Quyền tải tệp gốc</p>
        <div className="grid grid-cols-1 gap-1">
          {(["ALL", "ALLOWED", "RESTRICTED"] as const).map((val) => {
            const active = extraFilters.download === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onChangeExtraFilters({ ...extraFilters, download: val })}
                className={`flex h-8 items-center justify-between rounded-[5px] border px-2.5 text-[12.5px] font-medium cursor-pointer ${
                  active
                    ? "border-[#0E4DA4] bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                    : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <span>{DOWNLOAD_LABELS[val]}</span>
                {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {showUploaderFilter && availableUploaders.length > 0 && (
        <div>
          <label
            htmlFor="doc-uploader-filter"
            className="mb-1.5 block text-[12px] font-semibold text-[#64748B]"
          >
            Người tải lên
          </label>
          <select
            id="doc-uploader-filter"
            value={extraFilters.uploader}
            onChange={(e) =>
              onChangeExtraFilters({ ...extraFilters, uploader: e.target.value })
            }
            className="h-9 w-full rounded-[5px] border border-[#E2E8F0] bg-white px-2.5 text-[13px] text-[#0F172A] focus:border-[#0E4DA4] focus:outline-none"
          >
            <option value="">Tất cả người tải</option>
            {availableUploaders.map((uploader) => (
              <option key={uploader.key} value={uploader.key}>
                {uploader.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-[#64748B]">Sắp xếp</p>
        <div className="grid grid-cols-1 gap-1">
          {(["NEWEST", "OLDEST", "TITLE_ASC"] as const).map((sortKey) => {
            const active = extraFilters.sort === sortKey;
            return (
              <button
                key={sortKey}
                type="button"
                onClick={() => onChangeExtraFilters({ ...extraFilters, sort: sortKey })}
                className={`flex h-8 items-center justify-between rounded-[5px] border px-2.5 text-[12.5px] font-medium cursor-pointer ${
                  active
                    ? "border-[#0E4DA4] bg-[#EFF6FF] font-semibold text-[#0E4DA4]"
                    : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <span>{SORT_LABELS[sortKey]}</span>
                {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5">
        <button
          type="button"
          onClick={onReset}
          className="h-8 rounded-[5px] px-2.5 text-[12.5px] font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
        >
          Xóa lọc
        </button>
        <button
          type="button"
          onClick={onDone}
          className={DOC_BTN_COMPACT_PRIMARY}
        >
          Áp dụng
        </button>
      </div>
    </div>
  );
}
