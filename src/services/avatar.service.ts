import { apiClient } from "@/lib/api/api-client";
import { ApiClientError } from "@/lib/api/api-error";

export const avatarService = {
  async get(accountId: string) {
    try {
      const { blob } = await apiClient.getBlob(`/users/${accountId}/avatar`);
      return blob;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 404) return null;
      throw error;
    }
  },

  update(accountId: string, file: File) {
    const body = new FormData();
    body.append("file", file);
    return apiClient.put<void>("/users/me/avatar", body, { expectedAccountId: accountId });
  },

  remove(accountId: string) {
    return apiClient.delete<void>("/users/me/avatar", { expectedAccountId: accountId });
  },
};
