import { useRef, useState, type ReactNode } from "react";
import { MoreHorizontal } from "@/components/icons/hugeicons";
import { DocumentBottomSheet } from "@/components/documents/DocumentBottomSheet";

export interface DocumentRowActionItem {
  id: string;
  label: string;
  icon?: ReactNode;
  tone?: "default" | "danger";
  separatorBefore?: boolean;
  disabled?: boolean;
  onSelect: (triggerEl?: HTMLButtonElement | null) => void;
}

export function DocumentRowActionsMenu({
  documentTitle,
  items,
}: {
  documentTitle: string;
  items: DocumentRowActionItem[];
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Thao tác khác cho ${documentTitle}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-[6px] border border-transparent text-[#64748B] transition-colors hover:border-[#E2E8F0] hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] sm:min-h-8 sm:min-w-8 sm:h-8 sm:w-8 cursor-pointer ${
          open ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]" : ""
        }`}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      <DocumentBottomSheet
        open={open}
        anchorRef={triggerRef}
        onClose={() => setOpen(false)}
        title={documentTitle}
        align="right"
        widthClass="w-56"
        ariaLabel={`Thao tác cho ${documentTitle}`}
      >
        <div className="space-y-0.5 p-1 text-[13px]">
          {items.map((item) => (
            <div key={item.id}>
              {item.separatorBefore && (
                <div className="my-1 border-t border-[#E2E8F0]" />
              )}
              <button
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect(triggerRef.current);
                }}
                className={`flex min-h-10 w-full items-center gap-2.5 rounded-[5px] px-2.5 py-2 text-left font-medium transition-colors sm:min-h-9 sm:py-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.tone === "danger"
                    ? "text-[#B91C1C] hover:bg-[#FEF2F2]"
                    : "text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                {item.icon && (
                  <span
                    className={`shrink-0 ${
                      item.tone === "danger" ? "text-[#B91C1C]" : "text-[#64748B]"
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </DocumentBottomSheet>
    </>
  );
}
