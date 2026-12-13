export const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024; 
export const ALLOWED_DOCUMENT_EXTENSIONS = [".pdf", ".docx"] as const;
export const MAX_DOCUMENT_DESCRIPTION_LENGTH = 2000;
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

function isDescriptionSpace(char: string): boolean {
  return char.charCodeAt(0) <= 32 || /[\s\u0085]/.test(char);
}

export function normalizeDocumentDescription(value?: string | null): string {
  if (!value) return "";
  let start = 0;
  let end = value.length;
  while (start < end && isDescriptionSpace(value[start])) start++;
  while (end > start && isDescriptionSpace(value[end - 1])) end--;
  return value.slice(start, end);
}

export function validateDocumentDescription(value?: string | null): string | null {
  const description = normalizeDocumentDescription(value);
  if (!description) return "Vui lòng nhập mô tả tài liệu.";
  if (Array.from(description).length > MAX_DOCUMENT_DESCRIPTION_LENGTH) {
    return "Mô tả không được vượt quá 2.000 ký tự.";
  }
  return null;
}

export function validateDocumentUploadForm(
  file: File | null,
  title: string,
  description: string
): string | null {
  if (!file) {
    return "Vui lòng chọn tệp tài liệu (.pdf hoặc .docx) để tải lên.";
  }

  if (file.size <= 0) {
    return "Tệp tài liệu không được rỗng.";
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return "Kích thước tệp tài liệu không được vượt quá 20 MB (QĐ09).";
  }

  const fileName = file.name.trim();
  if (!fileName || fileName.length > 255) {
    return "Tên tệp gốc không hợp lệ hoặc vượt quá 255 ký tự.";
  }

  const lowerName = fileName.toLowerCase();
  const hasValidExt = ALLOWED_DOCUMENT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  if (!hasValidExt) {
    return "Hệ thống chỉ chấp nhận định dạng tệp PDF (.pdf) hoặc Word (.docx) theo QĐ09.";
  }

  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return "Vui lòng nhập tiêu đề chính thức của tài liệu.";
  }

  if (cleanTitle.length > 255) {
    return "Tiêu đề tài liệu không được vượt quá 255 ký tự.";
  }

  return validateDocumentDescription(description);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export interface DocumentMetadataSnapshot {
  title: string;
  description: string | null;
  allowDownload: boolean;
}

export function normalizeOptionalDescription(
  value?: string | null
): string | null {
  return normalizeDocumentDescription(value) || null;
}

export function hasDocumentMetadataChanges(
  current: DocumentMetadataSnapshot,
  proposed: DocumentMetadataSnapshot
): boolean {
  return (
    proposed.title.trim() !== current.title.trim() ||
    normalizeOptionalDescription(proposed.description) !==
      normalizeOptionalDescription(current.description) ||
    Boolean(proposed.allowDownload) !== Boolean(current.allowDownload)
  );
}

export function validateDocumentUpdateForm(
  current: DocumentMetadataSnapshot,
  title: string,
  description: string,
  allowDownload: boolean
): string | null {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return "Vui lòng nhập tên tài liệu.";
  }

  if (cleanTitle.length > 255) {
    return "Tên tài liệu không được vượt quá 255 ký tự.";
  }

  const descriptionError = validateDocumentDescription(description);
  if (descriptionError) return descriptionError;

  if (
    !hasDocumentMetadataChanges(current, {
      title: cleanTitle,
      description,
      allowDownload,
    })
  ) {
    return "Chưa có thông tin nào thay đổi so với hiện tại.";
  }

  return null;
}
