import { useEffect, useRef } from "react";
import { AlertTriangle, Loader2, X } from "@/components/icons/hugeicons";
import type { DocumentItem } from "@/types/document";
import { formatFileSize } from "@/validations/document.validation";
import {
  DOC_BTN_MODAL_DANGER,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_BODY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
} from "./documentTableStyles";

export interface DocumentDeleteRequestModalProps {
  open: boolean;
  document: DocumentItem | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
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

export function DocumentDeleteRequestModal(
  props: DocumentDeleteRequestModalProps
) {
  if (!props.open || !props.document) return null;

  return (
    <DocumentDeleteRequestModalContent
      key={props.document.documentId}
      document={props.document}
      isSubmitting={props.isSubmitting}
      errorMessage={props.errorMessage}
      onClose={props.onClose}
      onConfirm={props.onConfirm}
    />
  );
}

interface DocumentDeleteRequestModalContentProps {
  document: DocumentItem;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

function DocumentDeleteRequestModalContent({
  document: doc,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: DocumentDeleteRequestModalContentProps) {
  const isDraft = doc.lifecycleStatus === "DRAFT";
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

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
      aria-labelledby="delete-document-request-title"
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
                id="delete-document-request-title"
                className="font-display text-[20px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-950)]"
              >
                {isDraft ? "Xóa bản nháp" : "Yêu cầu ngừng sử dụng tài liệu"}
              </h3>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => {
                if (!isSubmitting) onClose();
              }}
              disabled={isSubmitting}
              aria-label="Đóng hộp thoại"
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

          <div className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)]/80 p-3.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--citation-amber-bg)] text-[var(--citation-amber-text)]"
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div className="space-y-1 leading-relaxed text-[var(--citation-amber-text)]">
              <p className="text-[14px] font-semibold">
                {isDraft
                  ? "Bản nháp và tệp gốc sẽ bị xóa vĩnh viễn."
                  : "Tài liệu vẫn hoạt động cho đến khi Quản trị viên duyệt."}
              </p>
              <p className="text-[13.5px]">
                {isDraft
                  ? "Lịch sử yêu cầu bị từ chối vẫn được giữ."
                  : "Sau khi duyệt, tài liệu sẽ được lưu trữ và không thể mở hoặc tải từ kho. Lịch sử xét duyệt vẫn được giữ."}
              </p>
            </div>
          </div>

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
              Quyền tải
            </dt>
            <dd className="text-[14px] font-semibold text-[var(--ink-950)]">
              {doc.allowDownload ? "Cho phép tải" : "Không cho phép tải"}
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

        <div className={`${DOC_MODAL_FOOTER} flex flex-wrap justify-end gap-2.5`}>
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
            onClick={() => void onConfirm()}
            disabled={isSubmitting}
            className={DOC_BTN_MODAL_DANGER}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isDraft ? "Xóa bản nháp" : "Gửi yêu cầu"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
