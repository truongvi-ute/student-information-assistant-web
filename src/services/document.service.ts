import { apiClient, type BlobDownloadResult } from "@/lib/api/api-client";
import { ApiClientError } from "@/lib/api/api-error";
import type {
  CreateDocumentUpdateRequestPayload,
  DocumentContentResponse,
  DocumentRagRequestResponse,
  DocumentResponse,
  DocumentUploadResponse,
  RejectDocumentRagRequestPayload,
  UploadDocumentPayload,
} from "@/types/document";
import {
  normalizeDocumentDescription,
  validateDocumentDescription,
} from "@/validations/document.validation";

const PREVIEW_CACHE_LIMIT = 5;
const previewCache = new Map<string, BlobDownloadResult>();

function previewUrl(documentId: string): string {
  return `/documents/${encodeURIComponent(documentId)}/preview`;
}

function requireDescription(value: string): string {
  const error = validateDocumentDescription(value);
  if (error) throw new Error(error);
  return normalizeDocumentDescription(value);
}

export const documentService = {
  /**
   * Tải lên tài liệu đào tạo mới (POST /api/documents - multipart/form-data).
   */
  async uploadDocument(
    payload: UploadDocumentPayload
  ): Promise<DocumentUploadResponse> {
    const formData = new FormData();
    formData.append("file", payload.file);
    formData.append("title", payload.title.trim());

    formData.append("description", requireDescription(payload.description));

    formData.append(
      "allowDownload",
      String(payload.allowDownload ?? true)
    );

    return apiClient.post<DocumentUploadResponse>("/documents", formData);
  },

  /**
   * Lấy danh sách tài liệu từ cơ sở dữ liệu (GET /api/documents).
   */
  async getDocuments(): Promise<DocumentResponse[]> {
    const docs = await apiClient.get<DocumentResponse[]>("/documents");
    for (const doc of docs) {
      if (
        doc.lifecycleStatus === "ARCHIVED" ||
        (doc.lifecycleStatus === "DRAFT" &&
          (doc.ragStatus === "PROCESSING" || doc.ragStatus === "FAILED"))
      ) {
        previewCache.delete(doc.documentId);
      }
    }
    return docs;
  },

  /**
   * Advisor gửi yêu cầu thêm tài liệu vào kho RAG (POST /api/document-requests/documents/{documentId}).
   */
  async createAddRequest(documentId: string): Promise<string> {
    return apiClient.post<string>(`/document-requests/documents/${documentId}`);
  },

  /**
   * Advisor lưu thông tin bản nháp trước khi gửi duyệt.
   */
  async updateDraft(
    documentId: string,
    payload: CreateDocumentUpdateRequestPayload
  ): Promise<void> {
    const normalizedPayload: CreateDocumentUpdateRequestPayload = {
      title: payload.title.trim(),
      description: requireDescription(payload.description),
      allowDownload: Boolean(payload.allowDownload),
    };
    return apiClient.put<void>(
      `/documents/${encodeURIComponent(documentId)}/draft`,
      normalizedPayload
    );
  },

  /**
   * Advisor gửi đề xuất ngừng sử dụng tài liệu (POST /api/document-requests/documents/{documentId}/delete).
   */
  async createDeleteRequest(documentId: string): Promise<string> {
    return apiClient.post<string>(
      `/document-requests/documents/${encodeURIComponent(documentId)}/delete`
    );
  },

  async deleteDraft(documentId: string): Promise<void> {
    await apiClient.delete<void>(`/documents/${encodeURIComponent(documentId)}/draft`);
    previewCache.delete(documentId);
  },

  evictDocumentPreviewCache(documentId: string): void {
    previewCache.delete(documentId);
  },

  async retryRag(documentId: string): Promise<void> {
    await apiClient.post<void>(`/document-requests/documents/${encodeURIComponent(documentId)}/retry-rag`);
  },

  /**
   * Advisor xem danh sách yêu cầu của chính mình (GET /api/document-requests/mine).
   */
  async getMyRequests(): Promise<DocumentRagRequestResponse[]> {
    return apiClient.get<DocumentRagRequestResponse[]>("/document-requests/mine");
  },

  /**
   * Admin xem danh sách các yêu cầu đang chờ duyệt (GET /api/document-requests/pending).
   */
  async getPendingRequests(): Promise<DocumentRagRequestResponse[]> {
    return apiClient.get<DocumentRagRequestResponse[]>("/document-requests/pending");
  },

  /**
   * Admin tải tệp gốc của yêu cầu ADD đang chờ duyệt để kiểm tra nội dung (GET /api/document-requests/{requestId}/file).
   */
  async getReviewFile(
    requestId: string,
    options?: { signal?: AbortSignal }
  ): Promise<BlobDownloadResult> {
    options?.signal?.throwIfAborted();
    return apiClient.getBlob(
      `/document-requests/${encodeURIComponent(requestId)}/file`,
      options
    );
  },

  /**
   * Admin phê duyệt yêu cầu (POST /api/document-requests/{requestId}/approve).
   */
  async approveRequest(requestId: string): Promise<void> {
    return apiClient.post<void>(`/document-requests/${requestId}/approve`);
  },

  /**
   * Admin từ chối yêu cầu kèm lý do (POST /api/document-requests/{requestId}/reject).
   */
  async rejectRequest(
    requestId: string,
    reason: string
  ): Promise<void> {
    return apiClient.post<void>(`/document-requests/${requestId}/reject`, {
      reason,
    } as RejectDocumentRagRequestPayload);
  },

  /**
   * Lấy nội dung Markdown chuẩn hóa của tài liệu để xem trước và tô sáng (GET /api/documents/{documentId}/content).
   */
  async getDocumentContent(
    documentId: string,
    options?: { signal?: AbortSignal; cache?: RequestCache }
  ): Promise<DocumentContentResponse> {
    return apiClient.get<DocumentContentResponse>(
      `/documents/${encodeURIComponent(documentId)}/content`,
      options
    );
  },

  // Nguồn trong hội thoại cũ có thể đã ngừng sử dụng kể từ lần xem trước.
  async previewCitation(documentId: string) {
    const result = await apiClient.getBlob(previewUrl(documentId), { cache: "no-store" });
    return { ...result, allowDownload: result.allowDownload === true };
  },

  async downloadCitation(documentId: string): Promise<BlobDownloadResult | null> {
    try {
      return await documentService.downloadDocument(documentId);
    } catch (err) {
      if (!(err instanceof ApiClientError) || err.status !== 403) throw err;

      // Cả tài liệu đã lưu trữ và tài liệu chỉ cho xem đều trả 403 khi tải.
      await documentService.getDocumentContent(documentId, { cache: "no-store" });
      return null;
    }
  },

  /**
   * Xem trước file gốc của tài liệu (inline) từ RustFS (GET /api/documents/{documentId}/preview).
   * Cache LRU nhẹ trong bộ nhớ để mở lại cùng tài liệu tức thì.
   */
  async previewDocument(
    documentId: string,
    options?: { signal?: AbortSignal }
  ): Promise<BlobDownloadResult> {
    options?.signal?.throwIfAborted();
    const cached = previewCache.get(documentId);
    if (cached) {
      previewCache.delete(documentId);
      previewCache.set(documentId, cached);
      return cached;
    }

    let result: BlobDownloadResult;
    try {
      result = await apiClient.getBlob(previewUrl(documentId), options);
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        (err.status === 403 || err.status === 404)
      ) {
        previewCache.delete(documentId);
      }
      throw err;
    }

    if (previewCache.size >= PREVIEW_CACHE_LIMIT) {
      const oldestKey = previewCache.keys().next().value;
      if (oldestKey !== undefined) {
        previewCache.delete(oldestKey);
      }
    }
    previewCache.set(documentId, result);
    return result;
  },

  /**
   * Tải file gốc của tài liệu từ RustFS (GET /api/documents/{documentId}/download).
   */
  async downloadDocument(
    documentId: string,
    options?: { signal?: AbortSignal }
  ): Promise<BlobDownloadResult> {
    return apiClient.getBlob(
      `/documents/${encodeURIComponent(documentId)}/download`,
      options
    );
  },
};
