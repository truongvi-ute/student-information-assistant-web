import { apiClient } from "@/lib/api/api-client";

export interface DocumentNotification {
  id: string;
  requestId: string;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPage {
  content: DocumentNotification[];
  page: { number: number; totalPages: number };
}

export const notificationService = {
  getPage(page: number) {
    return apiClient.get<NotificationPage>(`/notifications?page=${page}&size=10`);
  },

  getUnreadCount() {
    return apiClient.get<{ unreadCount: number }>("/notifications/unread-count");
  },

  markAsRead(id: string) {
    return apiClient.patch<void>(`/notifications/${encodeURIComponent(id)}/read`);
  },

  markAllAsRead() {
    return apiClient.patch<void>("/notifications/read-all");
  },
};
