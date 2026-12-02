import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Eraser, FileText, Loader2, X } from "@/components/icons/hugeicons";
import type {
  CreateDocumentUpdateRequestPayload,
  DocumentItem,
} from "@/types/document";
import {
  formatFileSize,
  hasDocumentMetadataChanges,
  normalizeOptionalDescription,
  validateDocumentUpdateForm,
} from "@/validations/document.validation";
import {
  DOC_BTN_MODAL_DANGER,
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_BODY,
  DOC_MODAL_CHECKBOX_ROW,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_INPUT,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
  DOC_MODAL_TEXTAREA,
} from "./documentTableStyles";

export interface DocumentUpdateRequestModalProps {
  open: boolean;
  document: DocumentItem | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateDocumentUpdateRequestPayload) => Promise<void> | void;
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

export function DocumentUpdateRequestModal(
  props: DocumentUpdateRequestModalProps
) {
  if (!props.open || !props.document) return null;

  return (
    <DocumentUpdateRequestModalContent
      key={props.document.documentId}
      document={props.document}
      isSubmitting={props.isSubmitting}
      errorMessage={props.errorMessage}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  );
}

interface DocumentUpdateRequestModalContentProps {
  document: DocumentItem;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateDocumentUpdateRequestPayload) => Promise<void> | void;
}

function DocumentUpdateRequestModalContent({
  document: doc,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: DocumentUpdateRequestModalContentProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const keepEditingButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [title, setTitle] = useState(doc.title);
  const [description, setDescription] = useState(doc.description ?? "");
  const [allowDownload, setAllowDownload] = useState(doc.allowDownload);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const currentSnapshot = {
    title: doc.title,
    description: normalizeOptionalDescription(doc.description),
    allowDownload: doc.allowDownload,
  };

  const normalizedProposedDescription = normalizeOptionalDescription(description);
  const hasChanges = hasDocumentMetadataChanges(currentSnapshot, {
    title,
    description: normalizedProposedDescription,
    allowDownload,
  });
  const isClearingDescription =
    currentSnapshot.description !== null && normalizedProposedDescription === null;
  const isChangingAllowDownload = allowDownload !== currentSnapshot.allowDownload;
  const isDiscardConfirmVisible =
    showDiscardConfirm && hasChanges && !isSubmitting;

  const handleRequestClose = useCallback(() => {
    if (isSubmitting) return;
    if (hasChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [hasChanges, isSubmitting, onClose]);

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
    if (isDiscardConfirmVisible) {
      keepEditingButtonRef.current?.focus();
    }
  }, [isDiscardConfirmVisible]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (isSubmitting) return;
        if (isDiscardConfirmVisible) {
          setShowDiscardConfirm(false);
          closeButtonRef.current?.focus();
          return;
        }
        handleRequestClose();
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
  }, [handleRequestClose, isDiscardConfirmVisible, isSubmitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const formError = validateDocumentUpdateForm(
      currentSnapshot,
      title,
      description,
      allowDownload
    );
    if (formError) {
      setValidationError(formError);
      return;
    }

    setValidationError(null);
    await onSubmit({
      title: title.trim(),
      description: normalizedProposedDescription,
      allowDownload,
    });
  };

  const activeError = validationError || errorMessage;

  return (
    <div
      className={DOC_MODAL_OVERLAY}
      onClick={handleRequestClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-document-request-title"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className={`${DOC_MODAL_PANEL} max-w-lg`}
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className={`${DOC_MODAL_BODY} space-y-4`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="update-document-request-title"
                  className="font-display text-[20px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-950)]"
                >
                  Sửa bản nháp
                </h3>
                <p className="mt-1 text-[13.5px] text-[var(--ink-muted-hero)]">
                  Lưu thông tin bản nháp trước khi gửi duyệt.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleRequestClose}
                disabled={isSubmitting}
                aria-label="Đóng hộp thoại sửa bản nháp"
                className={DOC_MODAL_CLOSE_BTN}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeError && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] p-3 text-[13px] font-medium text-[var(--status-error-fg)]"
              >
                {activeError}
              </div>
            )}

            <div className="border-y border-[var(--border-row)] bg-[var(--surface-file-box)] px-3.5 py-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--inbox-active-bg)] text-[var(--cobalt-start)]">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] text-[var(--ink-950)] [overflow-wrap:anywhere]">
                    <span className="font-medium text-[var(--ink-subtle)]">Tên tệp: </span>
                    <span className="font-semibold text-[var(--ink-950)]">
                      {doc.originalFilename}
                    </span>
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-muted-hero)]">
                    <span className="whitespace-nowrap tabular-nums">{formatFileSize(doc.sizeBytes)}</span> · Chỉ cập nhật tên tài liệu, mô tả và quyền tải; không thay thế tệp.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="update-doc-title"
                className="mb-1.5 block text-[13px] font-semibold text-[var(--ink-950)]"
              >
                Tên tài liệu <span className="text-[var(--status-error-fg)]">*</span>
              </label>
              <input
                id="update-doc-title"
                type="text"
                required
                maxLength={255}
                disabled={isSubmitting}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (validationError) setValidationError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="Nhập tên tài liệu"
                className={DOC_MODAL_INPUT}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="update-doc-description"
                  className="block text-[13px] font-semibold text-[var(--ink-950)]"
                >
                  Mô tả
                </label>
                {description.trim().length > 0 && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setDescription("");
                      if (validationError) setValidationError(null);
                      if (showDiscardConfirm) setShowDiscardConfirm(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[var(--citation-amber-text)] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>Xóa mô tả</span>
                  </button>
                )}
              </div>
              <textarea
                id="update-doc-description"
                rows={3}
                disabled={isSubmitting}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (validationError) setValidationError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="Để trống nếu muốn xóa mô tả hiện tại..."
                className={DOC_MODAL_TEXTAREA}
              />
            </div>

            <div className={DOC_MODAL_CHECKBOX_ROW}>
              <input
                type="checkbox"
                id="updateAllowDownloadCheck"
                disabled={isSubmitting}
                checked={allowDownload}
                onChange={(e) => {
                  setAllowDownload(e.target.checked);
                  if (validationError) setValidationError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                className="h-[18px] w-[18px] shrink-0 rounded border-[var(--border-input)] accent-[var(--cobalt-start)] cursor-pointer"
              />
              <label
                htmlFor="updateAllowDownloadCheck"
                className="cursor-pointer select-none text-[13.5px] font-medium text-[var(--ink-950)]"
              >
                Cho phép sinh viên tải tệp gốc về máy
              </label>
            </div>

            {(isClearingDescription || isChangingAllowDownload) && (
              <div className="space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--citation-amber-border)] bg-[var(--citation-amber-bg)]/75 p-3 text-[13px] text-[var(--citation-amber-text)]">
                {isClearingDescription && (
                  <p>
                    <span className="font-semibold">Xóa mô tả:</span> Mô tả hiện tại sẽ được xóa khi lưu.
                  </p>
                )}
                {isChangingAllowDownload && (
                  <p>
                    <span className="font-semibold">Quyền tải xuống:</span>{" "}
                    {currentSnapshot.allowDownload ? "Cho phép tải" : "Không cho phép tải"} →{" "}
                    {allowDownload ? "Cho phép tải" : "Không cho phép tải"}
                  </p>
                )}
              </div>
            )}

            {!hasChanges && !activeError && (
              <p className="text-[13px] text-[var(--ink-muted-hero)]">
                Thay đổi ít nhất một thông tin (tên tài liệu, mô tả hoặc quyền tải) để lưu.
              </p>
            )}
          </div>

          {isDiscardConfirmVisible ? (
            <div
              role="alert"
              className="shrink-0 border-t border-[var(--citation-amber-border)]/35 bg-[var(--citation-amber-bg)]/75 px-6 py-4 sm:px-7"
            >
              <p className="text-[13.5px] font-semibold text-[var(--citation-amber-text)]">
                Bạn có thay đổi chưa lưu. Bạn muốn bỏ các thay đổi đang nhập?
              </p>
              <div className="mt-3 flex flex-wrap justify-end gap-2.5">
                <button
                  ref={keepEditingButtonRef}
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className={DOC_BTN_MODAL_SECONDARY}
                >
                  Tiếp tục chỉnh sửa
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className={DOC_BTN_MODAL_DANGER}
                >
                  Bỏ thay đổi
                </button>
              </div>
            </div>
          ) : (
            <div className={`${DOC_MODAL_FOOTER} flex justify-end gap-2.5`}>
              <button
                type="button"
                onClick={handleRequestClose}
                disabled={isSubmitting}
                className={DOC_BTN_MODAL_SECONDARY}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !title.trim() || !hasChanges}
                className={DOC_BTN_MODAL_PRIMARY}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Lưu bản nháp</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
