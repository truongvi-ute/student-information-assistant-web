import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { Upload, X, Loader2 } from "@/components/icons/hugeicons";
import { ApiClientError } from "@/lib/api/api-error";
import { documentService } from "@/services/document.service";
import type { DocumentUploadResponse } from "@/types/document";
import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  MAX_DOCUMENT_SIZE_BYTES,
  validateDocumentDescription,
  validateDocumentUploadForm,
} from "@/validations/document.validation";
import { DocumentDescriptionField } from "./DocumentDescriptionField";
import { DocumentFileTypeIcon } from "./DocumentSelectionControls";
import { formatFileSizeCompact, isPdfDocument } from "./DocumentStatusBadges";
import {
  DOC_BTN_MODAL_PRIMARY,
  DOC_BTN_MODAL_SECONDARY,
  DOC_MODAL_CLOSE_BTN,
  DOC_MODAL_INPUT,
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

function suggestTitleFromFilename(filename: string): string {
  return filename
    .replace(/\.(pdf|docx)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validateSelectedFileOnly(file: File | null): string | null {
  if (!file) {
    return "Vui lòng chọn tệp PDF hoặc DOCX để tải lên.";
  }
  if (file.size <= 0) {
    return "Tệp tài liệu không được rỗng.";
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return "Kích thước tệp không được vượt quá 20 MB.";
  }
  const fileName = file.name.trim();
  if (!fileName || fileName.length > 255) {
    return "Tên tệp gốc không hợp lệ hoặc vượt quá 255 ký tự.";
  }
  const lower = fileName.toLowerCase();
  if (!ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return "Hệ thống chỉ hỗ trợ định dạng PDF (.pdf) hoặc Word (.docx).";
  }
  return null;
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
  const serverErrorRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [hasManuallyEditedTitle, setHasManuallyEditedTitle] = useState(false);
  const [description, setDescription] = useState("");
  const [allowDownload, setAllowDownload] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [fileError, setFileError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [descForceError, setDescForceError] = useState<string | null>(null);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (serverError) serverErrorRef.current?.scrollIntoView({ block: "nearest" });
  }, [serverError]);

  const resetForm = useCallback(() => {
    setSelectedFile(null);
    setIsDragging(false);
    setTitle("");
    setHasManuallyEditedTitle(false);
    setDescription("");
    setAllowDownload(true);
    setFileError(null);
    setTitleError(null);
    setDescForceError(null);
    setServerError("");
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
      if (prevEl && typeof prevEl.focus === "function" && prevEl.isConnected) {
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

  const applyPickedFile = (file: File | null) => {
    setServerError("");
    if (!file) {
      setSelectedFile(null);
      setFileError(null);
      return;
    }

    const pickedError = validateSelectedFileOnly(file);
    if (pickedError) {
      setSelectedFile(null);
      setFileError(pickedError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setFileError(null);
    setSelectedFile(file);

    if (!hasManuallyEditedTitle) {
      setTitle(suggestTitleFromFilename(file.name));
      setTitleError(null);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    applyPickedFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isSubmitting) return;
    const file = e.dataTransfer.files?.[0] || null;
    applyPickedFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    setServerError("");
    const nextFileErr = validateSelectedFileOnly(selectedFile);
    const cleanTitle = title.trim();
    const nextTitleErr = !cleanTitle
      ? "Vui lòng nhập tên tài liệu."
      : cleanTitle.length > 255
        ? "Tên tài liệu không được vượt quá 255 ký tự."
        : null;
    const nextDescErr = validateDocumentDescription(description);

    setFileError(nextFileErr);
    setTitleError(nextTitleErr);
    setDescForceError(nextDescErr);

    const formError = validateDocumentUploadForm(selectedFile, title, description);
    if (nextFileErr || nextTitleErr || nextDescErr || formError || !selectedFile) {
      if (!nextFileErr && !nextTitleErr && !nextDescErr && formError) {
        setServerError(formError);
      }
      return;
    }

    try {
      submittingRef.current = true;
      setIsSubmitting(true);
      const response = await documentService.uploadDocument({
        file: selectedFile,
        title: cleanTitle,
        description,
        allowDownload,
      });

      resetForm();
      onUploadSuccess(response);
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 409 && err.error?.code === "DOCUMENT_DUPLICATE") {
          setServerError("Tệp này trùng nội dung với tài liệu đã có trong kho (kể cả tài liệu đã lưu trữ).");
        } else if (err.status === 0) {
          setServerError("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
        } else if (err.status === 413) {
          setServerError("Dung lượng tệp không được vượt quá 20 MB.");
        } else if (err.status === 400) {
          setServerError(err.message || "Vui lòng kiểm tra thông tin tài liệu và chọn tệp PDF hoặc DOCX hợp lệ.");
        } else if (err.status === 403) {
          setServerError("Tài khoản chưa được cấp quyền tải lên tài liệu.");
        } else {
          setServerError(err.message);
        }
      } else if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError("Không thể tải lên tài liệu. Vui lòng thử lại.");
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/20 backdrop-blur-[1px]"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-document-modal-title"
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-dvh w-full flex-col border-l border-[#E2E8F0] bg-white text-[#0F172A] shadow-xl sm:w-[500px]"
      >
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h3
                id="upload-document-modal-title"
                className="font-display text-[18px] font-bold leading-snug text-[#0F172A]"
              >
                Tải tài liệu mới
              </h3>
              <p className="mt-0.5 text-[13px] text-[#64748B]">
                Tải tệp PDF hoặc DOCX để tạo bản nháp trước khi gửi xét duyệt.
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              aria-label="Đóng drawer tải tài liệu"
              className={DOC_MODAL_CLOSE_BTN}
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Body */}
          <div className="doc-thin-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {serverError && (
              <div
                ref={serverErrorRef}
                role="alert"
                className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[13px] font-medium text-[#B91C1C]"
              >
                {serverError}
              </div>
            )}

            {/* Chọn hoặc kéo thả tệp */}
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#0F172A]">
                Tệp tài liệu <span className="text-[#B91C1C]">*</span>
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
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isSubmitting) setIsDragging(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isSubmitting) setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                  className={`flex min-h-[132px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed p-5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                    isDragging
                      ? "border-[#0E4DA4] bg-[#EFF6FF]"
                      : fileError
                        ? "border-[#DC2626] bg-[#FEF2F2]/40 hover:bg-[#FEF2F2]/70"
                        : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[var(--ink-800)] hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200/60 text-[var(--ink-800)]">
                    <Upload className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-medium text-[var(--ink-950)]">
                    Chọn hoặc kéo thả tệp PDF, DOCX
                  </span>
                  <span className="text-[12.5px] text-[#64748B]">
                    Dung lượng tối đa 20 MB
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <DocumentFileTypeIcon
                      filename={selectedFile.name}
                      mimeType={selectedFile.type}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-[#0F172A]" title={selectedFile.name}>
                        {selectedFile.name}
                      </p>
                      <p className="text-[12px] text-[#64748B] tabular-nums">
                        {isPdfDocument(selectedFile.name, selectedFile.type) ? "PDF" : "DOCX"} · {formatFileSizeCompact(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 rounded-[5px] border border-[#E2E8F0] bg-white px-2.5 py-1 text-[12.5px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    Đổi tệp
                  </button>
                </div>
              )}
              {fileError && (
                <p role="alert" className="mt-1.5 text-[12.5px] text-[#B91C1C]">
                  {fileError}
                </p>
              )}
            </div>

            {/* Tên tài liệu */}
            <div>
              <label
                htmlFor="upload-doc-title"
                className="mb-1.5 block text-[13px] font-semibold text-[#0F172A]"
              >
                Tên tài liệu <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="upload-doc-title"
                type="text"
                disabled={isSubmitting}
                maxLength={255}
                value={title}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setTitle(nextVal);
                  setHasManuallyEditedTitle(nextVal.trim().length > 0);
                  if (titleError) setTitleError(null);
                  if (serverError) setServerError("");
                }}
                aria-invalid={Boolean(titleError)}
                placeholder="Nhập tên hiển thị chính thức của tài liệu"
                className={`${DOC_MODAL_INPUT} ${titleError ? "border-[#DC2626]" : ""}`}
              />
              {titleError && (
                <p role="alert" className="mt-1.5 text-[12.5px] text-[#B91C1C]">
                  {titleError}
                </p>
              )}
            </div>

            {/* Mô tả */}
            <div>
              <DocumentDescriptionField
                id="upload-doc-description"
                rows={4}
                value={description}
                disabled={isSubmitting}
                onChange={(nextVal) => {
                  setDescription(nextVal);
                  if (descForceError) setDescForceError(validateDocumentDescription(nextVal));
                  if (serverError) setServerError("");
                }}
              />
              {descForceError && !description && (
                <p role="alert" className="mt-1 text-[12.5px] text-[#B91C1C]">
                  {descForceError}
                </p>
              )}
            </div>

            {/* Quyền tải tệp gốc */}
            <label
              htmlFor="allowDownloadCheck"
              className="flex cursor-pointer items-start gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3"
            >
              <input
                type="checkbox"
                id="allowDownloadCheck"
                disabled={isSubmitting}
                checked={allowDownload}
                onChange={(e) => setAllowDownload(e.target.checked)}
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
          </div>

          <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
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
              disabled={isSubmitting}
              className={DOC_BTN_MODAL_PRIMARY}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
              <span>{isSubmitting ? "Đang lưu nháp..." : "Lưu nháp"}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
