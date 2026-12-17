import { apiClient } from "@/lib/api/api-client";
import type {
  AccountStatusType,
  CreateAdvisorRequest,
  CreateAdvisorResponse,
  ManagedUser,
  ManagedUserPage,
  UserRoleType,
} from "@/types/admin";

export const adminUserService = {
  searchUsers(keyword: string, role: UserRoleType | "", status: AccountStatusType | "", page: number) {
    const query = new URLSearchParams({ page: String(page), size: "10" });
    if (keyword) query.set("keyword", keyword);
    if (role) query.set("role", role);
    if (status) query.set("status", status);
    return apiClient.get<ManagedUserPage>(`/admin/users?${query}`);
  },

  getUser(id: string) {
    return apiClient.get<ManagedUser>(`/admin/users/${id}`);
  },

  createAdvisor(payload: CreateAdvisorRequest) {
    return apiClient.post<CreateAdvisorResponse>("/admin/users/advisors", payload);
  },

  updateStatus(id: string, status: AccountStatusType) {
    return apiClient.patch<ManagedUser>(`/admin/users/${id}/status`, { status });
  },

  retryRevocation(id: string) {
    return apiClient.patch<ManagedUser>(`/admin/users/${id}/status?retryRevocation=true`, { status: "BLOCKED" });
  },
};
