import { useEffect, useRef } from "react";
import { Check, FileText } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { isPdfDocument } from "@/components/documents/DocumentStatusBadges";
import type { DocumentItem } from "@/types/document";

interface DocumentFileTypeIconProps {
  filename?: string | null;
  mimeType?: string | null;
  className?: string;
}

/**
 * Icon định dạng tệp dạng outline tinh tế (20px, không nền/khung bo trang trí).
 * PDF dùng đỏ trầm, DOCX dùng xanh dương để phân biệt nhanh trong danh sách.
 */
export function DocumentFileTypeIcon({
  filename,
  mimeType,
  className = "",
}: DocumentFileTypeIconProps) {
  const isPdf = isPdfDocument(filename, mimeType);
  return (
    <FileText
      aria-hidden="true"
      strokeWidth={1.65}
      className={`h-5 w-5 shrink-0 ${
        isPdf ? "text-[#B91C1C]" : "text-[#1D4ED8]"
      } ${className}`}
    />
  );
}

interface DocumentCustomCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onChange: () => void;
  mobile?: boolean;
}

/**
 * Checkbox 18px chuẩn hệ thống (accent #0E4DA4), hỗ trợ 3 trạng thái và vùng chạm mở rộng.
 */
export function DocumentCustomCheckbox({
  checked,
  indeterminate = false,
  disabled = false,
  ariaLabel,
  onChange,
  mobile = false,
}: DocumentCustomCheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const isActive = checked || indeterminate;

  return (
    <label
      onClick={(event) => event.stopPropagation()}
      className={`relative inline-flex h-6 w-6 shrink-0 items-center justify-center select-none ${
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      } ${
        mobile
          ? "after:content-[''] after:absolute after:-inset-2.5"
          : "after:content-[''] after:absolute after:-inset-1.5"
      }`}
    >
      <input
        ref={inputRef}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        aria-label={ariaLabel}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border-[1.5px] transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E4DA4]/40 peer-focus-visible:ring-offset-1 ${
          isActive
            ? "border-[#0E4DA4] bg-[#0E4DA4] text-white"
            : "border-[#94A3B8] bg-white hover:border-[#0E4DA4]"
        }`}
      >
        {indeterminate ? (
          <svg
            viewBox="0 0 12 12"
            className="h-3 w-3"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2.5 6H9.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : checked ? (
          <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
        ) : null}
      </span>
    </label>
  );
}

interface DocumentRowSelectSlotProps {
  doc: DocumentItem;
  variant?: "desktop" | "mobile";
}

export function DocumentRowSelectSlot({
  doc,
  variant = "desktop",
}: DocumentRowSelectSlotProps) {
  const { selected, isSelectionMode, toggleSelection } = useDocumentWorkspace();
  const isSelected = selected.has(doc.documentId);

  return (
    <div className="flex h-6 w-6 shrink-0 items-center justify-center">
      {isSelectionMode ? (
        <DocumentCustomCheckbox
          checked={isSelected}
          ariaLabel={`Chọn ${doc.title}`}
          onChange={() => toggleSelection(doc.documentId)}
          mobile={variant === "mobile"}
        />
      ) : (
        <DocumentFileTypeIcon
          filename={doc.originalFilename}
          mimeType={doc.mimeType}
        />
      )}
    </div>
  );
}

interface DocumentTableSelectionHeaderProps {
  visibleIds: string[];
  selectedCount: number;
}

/**
 * Header cột Tài liệu trên Desktop: ẩn checkbox ở trạng thái mặc định,
 * hiển thị checkbox 3 trạng thái và số lượng đã chọn khi vào chế độ chọn.
 */
export function DocumentTableSelectionHeader({
  visibleIds,
  selectedCount,
}: DocumentTableSelectionHeaderProps) {
  const { isSelectionMode, selected, toggleSelectAll } = useDocumentWorkspace();
  const totalVisible = visibleIds.length;
  const visibleSelectedCount = visibleIds.filter((id) => selected.has(id)).length;
  const allSelected = totalVisible > 0 && visibleSelectedCount === totalVisible;
  const indeterminate =
    visibleSelectedCount > 0 && visibleSelectedCount < totalVisible;

  if (!isSelectionMode) {
    return (
      <div className="flex min-h-[24px] items-center">
        <span>Tài liệu</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-[24px] items-center gap-3">
      <DocumentCustomCheckbox
        checked={allSelected}
        indeterminate={indeterminate}
        disabled={totalVisible === 0}
        ariaLabel="Chọn tất cả tài liệu đang hiển thị"
        onChange={() => toggleSelectAll(visibleIds)}
      />
      <span>Tài liệu</span>
      <span className="font-medium tabular-nums text-[12px] text-[#0E4DA4]">
        {selectedCount === 0 ? (
          "Chưa chọn"
        ) : (
          <>
            <span aria-hidden="true">
              {selectedCount}/{totalVisible}
            </span>
            <span className="sr-only">
              Đã chọn {selectedCount} trên {totalVisible} tài liệu
            </span>
          </>
        )}
      </span>
    </div>
  );
}

interface DocumentMobileSelectionBarProps {
  visibleIds: string[];
  selectedCount: number;
}

/**
 * Thanh ngữ cảnh chọn nhiều dành riêng cho Mobile khi người dùng chủ động bật "Chọn".
 */
export function DocumentMobileSelectionBar({
  visibleIds,
  selectedCount,
}: DocumentMobileSelectionBarProps) {
  const { isSelectionMode, selected, toggleSelectAll, exitSelectionMode } =
    useDocumentWorkspace();

  if (!isSelectionMode) return null;

  const totalVisible = visibleIds.length;
  const visibleSelectedCount = visibleIds.filter((id) => selected.has(id)).length;
  const allSelected = totalVisible > 0 && visibleSelectedCount === totalVisible;
  const indeterminate =
    visibleSelectedCount > 0 && visibleSelectedCount < totalVisible;

  return (
    <div
      role="region"
      aria-label="Chế độ chọn nhiều tài liệu"
      className="flex items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-1 @4xl:hidden"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <DocumentCustomCheckbox
          checked={allSelected}
          indeterminate={indeterminate}
          disabled={totalVisible === 0}
          ariaLabel="Chọn tất cả tài liệu đang hiển thị"
          onChange={() => toggleSelectAll(visibleIds)}
          mobile
        />
        <button
          type="button"
          disabled={totalVisible === 0}
          onClick={() => toggleSelectAll(visibleIds)}
          className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-[#0F172A] disabled:opacity-50 cursor-pointer"
        >
          {allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
        </button>
        <span className="text-[12.5px] font-semibold tabular-nums text-[#0E4DA4] whitespace-nowrap">
          ({selectedCount}/{totalVisible})
        </span>
      </div>

      <button
        type="button"
        onClick={exitSelectionMode}
        className="inline-flex min-h-[44px] shrink-0 items-center px-2.5 text-[13px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[6px]"
      >
        Hủy
      </button>
    </div>
  );
}
