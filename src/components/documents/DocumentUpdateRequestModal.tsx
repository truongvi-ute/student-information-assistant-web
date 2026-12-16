import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, X } from "@/components/icons/hugeicons";
import type {
  CreateDocumentUpdateRequestPayload,
  DocumentItem,
} from "@/types/document";
import {
  hasDocumentMetadataChanges,
  validateDocumentDescription,
  validateDocumentUpdateForm,
} from "@/validations/document.validation";
import { DocumentDescriptionField } from "./DocumentDescriptionField";
import { DocumentFileTypeIcon } from "./DocumentSelectionControls";
import { formatFileSizeCompact, isPdfDocument } from "./DocumentStatusBadges";
import {
  DOC_BTN_MODAL_DANGER,
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_INPUT,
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
  const [titleError, setTitleError] = useState<string | null>(null);
  const [descForceError, setDescForceError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const currentSnapshot = {
    title: doc.title,
    description: doc.description,
    allowDownload: doc.allowDownload,
  };

  const hasChanges = hasDocumentMetadataChanges(currentSnapshot, {
    title,
    description,
    allowDownload,
  });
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
      if (prevEl && typeof prevEl.focus === "function" && prevEl.isConnected) {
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

    const cleanTitle = title.trim();
    const nextTitleErr = !cleanTitle
      ? "Vui lòng nhập tên tài liệu."
      : cleanTitle.length > 255
        ? "Tên tài liệu không được vượt quá 255 ký tự."
        : null;
    const nextDescErr = validateDocumentDescription(description);

    setTitleError(nextTitleErr);
    setDescForceError(nextDescErr);

    const formError = validateDocumentUpdateForm(
      currentSnapshot,
      title,
      description,
      allowDownload
    );
    if (nextTitleErr || nextDescErr || formError) {
      if (!nextTitleErr && !nextDescErr && formError) {
        setValidationError(formError);
      }
      return;
    }

    setValidationError(null);
    await onSubmit({
      title: cleanTitle,
      description,
      allowDownload,
    });
  };

  const activeError = validationError || errorMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/20 backdrop-blur-[1px]"
      onClick={handleRequestClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-document-request-title"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-dvh w-full flex-col border-l border-[#E2E8F0] bg-white text-[#0F172A] shadow-xl sm:w-[500px]"
      >
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h3
                id="update-document-request-title"
                className="font-display text-[18px] font-bold leading-snug text-[#0F172A]"
              >
                Sửa bản nháp
              </h3>
              <p className="mt-0.5 text-[13px] text-[#64748B]">
                Cập nhật tên tài liệu, mô tả và quyền tải trước khi gửi duyệt.
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleRequestClose}
              disabled={isSubmitting}
              aria-label="Đóng drawer sửa bản nháp"
              className={DOC_MODAL_CLOSE_BTN}
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="doc-thin-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {activeError && (
              <div
                role="alert"
                className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[13px] font-medium text-[#B91C1C]"
              >
                {activeError}
              </div>
            )}

            {/* Tệp gốc chỉ đọc */}
            <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-start gap-2.5">
                <div className="pt-0.5">
                  <DocumentFileTypeIcon
                    filename={doc.originalFilename}
                    mimeType={doc.mimeType}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-[#0F172A]" title={doc.originalFilename}>
                    {doc.originalFilename}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">
                    <span>
                      {isPdfDocument(doc.originalFilename, doc.mimeType) ? "PDF" : "DOCX"}
                    </span>{" "}
                    · <span className="tabular-nums">{formatFileSizeCompact(doc.sizeBytes)}</span>
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-[#475569]">
                    Tệp gốc được giữ nguyên khi sửa bản nháp. Nếu cần thay đổi nội dung tệp, hãy tải tài liệu mới.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="update-doc-title"
                className="mb-1.5 block text-[13px] font-semibold text-[#0F172A]"
              >
                Tên tài liệu <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="update-doc-title"
                type="text"
                maxLength={255}
                disabled={isSubmitting}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError(null);
                  if (validationError) setValidationError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                aria-invalid={Boolean(titleError)}
                placeholder="Nhập tên tài liệu"
                className={`${DOC_MODAL_INPUT} ${titleError ? "border-[#DC2626]" : ""}`}
              />
              {titleError && (
                <p role="alert" className="mt-1.5 text-[12.5px] text-[#B91C1C]">
                  {titleError}
                </p>
              )}
            </div>

            <div>
              <DocumentDescriptionField
                id="update-doc-description"
                rows={4}
                value={description}
                disabled={isSubmitting}
                onChange={(value) => {
                  setDescription(value);
                  if (descForceError) setDescForceError(validateDocumentDescription(value));
                  if (validationError) setValidationError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
              />
              {descForceError && !description && (
                <p role="alert" className="mt-1 text-[12.5px] text-[#B91C1C]">
                  {descForceError}
                </p>
              )}
            </div>

            <label
              htmlFor="updateAllowDownloadCheck"
              className="flex cursor-pointer items-start gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3"
            >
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
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#0E4DA4] cursor-pointer"
              />
              <span className="select-none">
                <span className="block text-[13.5px] font-medium text-[#0F172A]">
                  Cho phép sinh viên tải tệp gốc
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-[#64748B]">
                  Khi tắt, Chatbot vẫn có thể sử dụng nội dung sau khi tài liệu được duyệt và xử lý thành công.
                </span>
              </span>
            </label>

            {isChangingAllowDownload && (
              <div className="rounded-[6px] border border-[#F59E0B]/40 bg-[#FFFBEB] px-3.5 py-2.5 text-[13px] text-[#92400E]">
                <span className="font-semibold">Quyền tải:</span>{" "}
                {currentSnapshot.allowDownload ? "Cho phép tải" : "Hạn chế tải"} →{" "}
                {allowDownload ? "Cho phép tải" : "Hạn chế tải"}
              </div>
            )}

            {!hasChanges && !activeError && (
              <p className="text-[12.5px] text-[#64748B]">
                {validateDocumentDescription(doc.description)
                  ? "Bổ sung mô tả và lưu bản nháp trước khi gửi duyệt."
                  : "Thay đổi ít nhất một thông tin (tên tài liệu, mô tả hoặc quyền tải) để lưu."}
              </p>
            )}
          </div>

          {isDiscardConfirmVisible ? (
            <div
              role="alert"
              className="shrink-0 border-t border-[#F59E0B]/35 bg-[#FFFBEB] px-6 py-4"
            >
              <p className="text-[13.5px] font-semibold text-[#92400E]">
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
            <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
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
                disabled={isSubmitting || !title.trim() || !hasChanges || Boolean(validateDocumentDescription(description))}
                className={DOC_BTN_MODAL_PRIMARY}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
                <span>Lưu bản nháp</span>
              </button>
            </footer>
          )}
        </form>
      </div>
    </div>
  );
}
