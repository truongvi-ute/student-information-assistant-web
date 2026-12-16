import { apiClient } from "@/lib/api/api-client";
import type { AdminPage, CategoryItem, CategoryStatus, CategoryTabKey } from "@/types/admin";

export const adminCatalogService = {
  search(type: CategoryTabKey, keyword: string, status: CategoryStatus | "", page: number) {
    const query = new URLSearchParams({ page: String(page), size: "10" });
    if (keyword) query.set("keyword", keyword);
    if (status) query.set("status", status);
    return apiClient.get<AdminPage<CategoryItem>>(`/admin/catalogs/${type}?${query}`);
  },

  create(type: CategoryTabKey, name: string) {
    return apiClient.post<CategoryItem>(`/admin/catalogs/${type}`, { name });
  },

  rename(type: CategoryTabKey, id: string, name: string) {
    return apiClient.put<CategoryItem>(`/admin/catalogs/${type}/${id}`, { name });
  },

  updateStatus(type: CategoryTabKey, id: string, status: CategoryStatus) {
    return apiClient.patch<CategoryItem>(`/admin/catalogs/${type}/${id}/status`, { status });
  },

  remove(type: CategoryTabKey, id: string) {
    return apiClient.delete<void>(`/admin/catalogs/${type}/${id}`);
  },
};
