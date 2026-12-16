import { Fragment, useRef, useState } from "react";
import { ChevronRight, Folder, Layers } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { FloatingPopover } from "@/components/documents/FloatingPopover";

interface DocumentFolderBreadcrumbProps {
  rootLabel: string;
}

/**
 * Breadcrumb chuyên biệt đặt ngay phía trên bảng khi đang xem một thư mục.
 * Không tạo hàng trống khi đang ở phạm vi Thư viện.
 */
export function DocumentFolderBreadcrumb({
  rootLabel,
}: DocumentFolderBreadcrumbProps) {
  const { activeFolder, activeFolderPath, selectAllDocuments, selectFolderScope } =
    useDocumentWorkspace();
  const [collapsedOpen, setCollapsedOpen] = useState(false);
  const collapsedBtnRef = useRef<HTMLButtonElement>(null);

  if (!activeFolder || activeFolderPath.length === 0) {
    return null;
  }

  const canCollapseMiddle = activeFolderPath.length >= 4;
  const firstSegment = activeFolderPath[0];
  const middleSegments = canCollapseMiddle ? activeFolderPath.slice(1, -2) : [];
  const trailingSegments = canCollapseMiddle
    ? activeFolderPath.slice(-2)
    : activeFolderPath;

  return (
    <nav
      aria-label="Đường dẫn thư mục"
      className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-2 text-[12.5px] text-[#64748B] sm:px-6"
    >
      <button
        type="button"
        onClick={selectAllDocuments}
        className="inline-flex shrink-0 items-center gap-1 rounded-[4px] px-1 py-0.5 font-medium text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#0E4DA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
      >
        <Layers className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
        <span>{rootLabel}</span>
      </button>

      {canCollapseMiddle ? (
        <>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          <button
            type="button"
            title={firstSegment.name}
            onClick={() => selectFolderScope(firstSegment.id)}
            className="max-w-[140px] shrink-0 truncate rounded-[4px] px-1 py-0.5 font-medium text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#0E4DA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            {firstSegment.name}
          </button>

          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          <button
            ref={collapsedBtnRef}
            type="button"
            aria-expanded={collapsedOpen}
            aria-haspopup="dialog"
            aria-label="Hiện các thư mục trung gian"
            title={middleSegments.map((s) => s.name).join(" / ")}
            onClick={() => setCollapsedOpen((prev) => !prev)}
            className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-[4px] px-1.5 font-semibold text-[#64748B] hover:bg-[#E2E8F0]/70 hover:text-[#0E4DA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            …
          </button>

          <FloatingPopover
            open={collapsedOpen}
            anchorRef={collapsedBtnRef}
            onClose={() => setCollapsedOpen(false)}
            align="left"
            widthClass="w-60"
            ariaLabel="Thư mục trung gian"
          >
            <div className="p-1 text-[12.5px]">
              {middleSegments.map((seg, idx) => (
                <button
                  key={seg.id}
                  type="button"
                  style={{ paddingLeft: `${8 + idx * 10}px` }}
                  onClick={() => {
                    setCollapsedOpen(false);
                    selectFolderScope(seg.id);
                  }}
                  className="flex w-full items-center gap-2 rounded-[4px] py-1.5 pr-2 text-left text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#0E4DA4] cursor-pointer"
                >
                  <Folder className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{seg.name}</span>
                </button>
              ))}
            </div>
          </FloatingPopover>
        </>
      ) : null}

      {trailingSegments.map((segment, idx) => {
        const isLast = idx === trailingSegments.length - 1;
        return (
          <Fragment key={segment.id}>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
            {isLast ? (
              <span
                title={activeFolderPath.map((s) => s.name).join(" / ")}
                className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#0F172A]"
              >
                <Folder className="h-3.5 w-3.5 shrink-0 text-[#0E4DA4]" aria-hidden="true" />
                <span className="truncate">{segment.name}</span>
              </span>
            ) : (
              <button
                type="button"
                title={segment.name}
                onClick={() => selectFolderScope(segment.id)}
                className="max-w-[160px] shrink-0 truncate rounded-[4px] px-1 py-0.5 font-medium text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#0E4DA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
              >
                {segment.name}
              </button>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
