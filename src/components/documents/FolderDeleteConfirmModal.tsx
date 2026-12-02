import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "@/components/icons/hugeicons";
import type { DocumentFolder } from "@/components/documents/documentOrganization";
import {
  DOC_BTN_MODAL_DANGER,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_BODY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
} from "@/components/documents/documentTableStyles";

export function FolderDeleteConfirmModal({
  folder,
  descendantCount,
  saving,
  onClose,
  onConfirm,
}: {
  folder: DocumentFolder | null;
  descendantCount: number;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!folder) return;
    const raf = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [folder, saving, onClose]);

  if (!folder || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={DOC_MODAL_OVERLAY}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-folder-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className={`${DOC_MODAL_PANEL} max-w-md`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`${DOC_MODAL_BODY} space-y-3`}>
          <div className="flex items-start justify-between gap-3">
            <h3
              id="delete-folder-modal-title"
              className="font-display text-[18px] font-bold leading-snug text-[var(--ink-950)] [overflow-wrap:anywhere]"
            >
              Xóa thư mục “{folder.name}”?
            </h3>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                if (!saving) onClose();
              }}
              disabled={saving}
              aria-label="Đóng hộp thoại xác nhận xóa thư mục"
              className={DOC_MODAL_CLOSE_BTN}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[var(--ink-muted-hero)]">
            {descendantCount > 0 ? (
              <>
                Thư mục này dùng chung cho cả Quản trị viên và Tư vấn viên và có{" "}
                <strong className="font-semibold text-[var(--ink-950)] tabular-nums">
                  {descendantCount}
                </strong>{" "}
                thư mục con bên trong. Xóa sẽ gỡ toàn bộ nhánh khỏi cây chung của mọi người,{" "}
                <strong className="font-semibold text-[var(--ink-950)]">
                  không xóa tài liệu gốc khỏi hệ thống
                </strong>
                .
              </>
            ) : (
              <>
                Thư mục này dùng chung cho cả Quản trị viên và Tư vấn viên. Xóa sẽ gỡ thư mục khỏi cây chung của mọi người,{" "}
                <strong className="font-semibold text-[var(--ink-950)]">
                  không xóa tài liệu gốc khỏi hệ thống
                </strong>
                .
              </>
            )}
          </p>
        </div>
        <div className={`${DOC_MODAL_FOOTER} flex justify-end gap-2`}>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className={DOC_BTN_MODAL_SECONDARY}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onConfirm()}
            className={DOC_BTN_MODAL_DANGER}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Xóa thư mục</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
