import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Upload, FileText, X, Loader2 } from "@/components/icons/hugeicons";
import { ApiClientError } from "@/lib/api/api-error";
import { documentService } from "@/services/document.service";
import type { DocumentUploadResponse } from "@/types/document";
import {
  formatFileSize,
  validateDocumentDescription,
  validateDocumentUploadForm,
} from "@/validations/document.validation";
import { DocumentDescriptionField } from "./DocumentDescriptionField";
import {
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_BODY,
  DOC_MODAL_CHECKBOX_ROW,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_FOOTER,
  DOC_MODAL_INPUT,
  DOC_MODAL_OVERLAY,
  DOC_MODAL_PANEL,
} from "./documentTableStyles";

interface DocumentUploadModalProps {
  open: boolean;
  onClose: () => void;
  onUploadSuccess: (uploaded: DocumentUploadResponse) => void;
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

export function DocumentUploadModal({
  open,
  onClose,
  onUploadSuccess,
}: DocumentUploadModalProps) {
  if (!open) return null;

  return (
    <DocumentUploadModalContent
      onClose={onClose}
      onUploadSuccess={onUploadSuccess}
    />
  );
}

function DocumentUploadModalContent({
  onClose,
  onUploadSuccess,
}: Omit<DocumentUploadModalProps, "open">) {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [allowDownload, setAllowDownload] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (errorMessage) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [errorMessage]);

  const resetForm = useCallback(() => {
    setSelectedFile(null);
    setTitle("");
    setDescription("");
    setAllowDownload(true);
    setErrorMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  }, [isSubmitting, onClose, resetForm]);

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
        handleClose();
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
  }, [handleClose]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage("");
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);

    if (file && !title.trim()) {
      const suggested = file.name
        .replace(/\.(pdf|docx)$/i, "")
        .replace(/_+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      setTitle(suggested);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    setErrorMessage("");
    const validationError = validateDocumentUploadForm(selectedFile, title, description);
    if (validationError || !selectedFile) {
      setErrorMessage(validationError || "Vui lòng kiểm tra lại thông tin.");
      return;
    }

    try {
      submittingRef.current = true;
      setIsSubmitting(true);
      const response = await documentService.uploadDocument({
        file: selectedFile,
        title: title.trim(),
        description,
        allowDownload,
      });

      resetForm();
      onUploadSuccess(response);
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409 && err.error?.code === "DOCUMENT_DUPLICATE") {
          setErrorMessage("Tệp này trùng nội dung với tài liệu đã có. Hệ thống kiểm tra cả tài liệu đã ngừng sử dụng.");
        } else if (err.status === 0) {
          setErrorMessage("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
        } else if (err.status === 413) {
          setErrorMessage("Dung lượng tệp không được vượt quá 20 MB.");
        } else if (err.status === 400) {
          setErrorMessage("Vui lòng kiểm tra thông tin tài liệu và chọn tệp PDF hoặc DOCX hợp lệ.");
        } else if (err.status === 403) {
          setErrorMessage("Tài khoản chưa được cấp quyền tải lên tài liệu.");
        } else {
          setErrorMessage(err.message);
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể tải lên tài liệu. Vui lòng thử lại.");
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={DOC_MODAL_OVERLAY}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-document-modal-title"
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
                  id="upload-document-modal-title"
                  className="font-display text-[20px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-950)]"
                >
                  Tải lên tài liệu
                </h3>
                <p className="mt-1 text-[13.5px] text-[var(--ink-muted-hero)]">
                  Tải tệp PDF hoặc DOCX để tạo bản nháp trước khi gửi duyệt.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                aria-label="Đóng hộp thoại tải lên tài liệu"
                className={DOC_MODAL_CLOSE_BTN}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {errorMessage && (
              <div ref={errorRef} role="alert" className="rounded-[var(--radius-sm)] border border-[var(--status-error-fg)]/35 bg-[var(--status-error-bg)] p-3 text-[13px] font-medium text-[var(--status-error-fg)]">
                {errorMessage}
              </div>
            )}

            {/* Chọn tệp */}
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[var(--ink-950)]">
                Tệp tài liệu <span className="text-[var(--status-error-fg)]">*</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                disabled={isSubmitting}
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="hidden"
              />

              {!selectedFile ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[160px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--border-input)] bg-[var(--surface-subtle)] p-6 text-center transition-colors duration-[120ms] hover:border-[var(--cobalt-start)] hover:bg-[var(--surface-dropzone-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--inbox-active-bg)] text-[var(--cobalt-start)]">
                    <Upload className="h-5 w-5" />
                  </span>
                  <span className="text-[14.5px] font-semibold text-[var(--cobalt-start)]">
                    Chọn tệp từ máy tính
                  </span>
                  <span className="text-[13px] text-[var(--ink-subtle)]">
                    Hỗ trợ PDF, DOCX (tối đa 20MB)
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 border-y border-[var(--border-row)] bg-[var(--surface-file-box)] px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--inbox-active-bg)] text-[var(--cobalt-start)]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[var(--ink-950)]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[12.5px] text-[var(--ink-subtle)] tabular-nums">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setErrorMessage("");
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="shrink-0 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--status-error-fg)] transition-colors duration-[120ms] hover:bg-[var(--status-error-bg)] cursor-pointer"
                  >
                    Đổi tệp
                  </button>
                </div>
              )}
            </div>

            {/* Tiêu đề */}
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[var(--ink-950)]">
                Tiêu đề tài liệu <span className="text-[var(--status-error-fg)]">*</span>
              </label>
              <input
                type="text"
                required
                disabled={isSubmitting}
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nhập tiêu đề tài liệu"
                className={DOC_MODAL_INPUT}
              />
            </div>

            {/* Mô tả */}
            <DocumentDescriptionField
              id="upload-doc-description"
              rows={2}
              value={description}
              disabled={isSubmitting}
              onChange={setDescription}
            />

            {/* Tùy chọn quyền tải */}
            <div className={DOC_MODAL_CHECKBOX_ROW}>
              <input
                type="checkbox"
                id="allowDownloadCheck"
                disabled={isSubmitting}
                checked={allowDownload}
                onChange={(e) => setAllowDownload(e.target.checked)}
                className="h-[18px] w-[18px] shrink-0 rounded border-[var(--border-input)] accent-[var(--cobalt-start)] cursor-pointer"
              />
              <label
                htmlFor="allowDownloadCheck"
                className="cursor-pointer select-none text-[13.5px] font-medium text-[var(--ink-950)]"
              >
                Cho phép sinh viên tải tệp gốc về máy
              </label>
            </div>
          </div>

          <div className={`${DOC_MODAL_FOOTER} flex justify-end gap-2.5`}>
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className={DOC_BTN_MODAL_SECONDARY}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(description && validateDocumentDescription(description))}
              className={DOC_BTN_MODAL_PRIMARY}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? "Đang xử lý..." : "Tải lên"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
