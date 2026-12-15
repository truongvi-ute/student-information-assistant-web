import { useCallback, useEffect, useRef, useState } from "react";
import { useConsultation } from "@/contexts/ConsultationContext";
import { ApiClientError } from "@/lib/api/api-error";
import { notificationService, type DocumentNotification, type NotificationPage } from "@/services/notification.service";

function errorMessage(error: unknown) {
  if (error instanceof ApiClientError && error.status === 403) {
    return "Bạn không có quyền xem thông báo tài liệu.";
  }
  if (error instanceof ApiClientError && error.status === 404) {
    return "Thông báo này không còn khả dụng.";
  }
  return "Không thể cập nhật thông báo.";
}

export function useDocumentNotifications() {
  const { subscribeSocketEvents, connectionStatus } = useConsultation();
  const [page, setPage] = useState(0);
  const [inbox, setInbox] = useState<NotificationPage>();
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const unsubscribe = subscribeSocketEvents({
      onNotification: refresh,
      onConnectionChange: (connected) => {
        if (connected) refresh();
      },
    });
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, [refresh, subscribeSocketEvents]);

  useEffect(() => {
    let active = true;
    // Dùng dữ liệu đã lưu để sự kiện đến muộn không làm tăng lại số chưa đọc.
    Promise.all([notificationService.getPage(page), notificationService.getUnreadCount()])
      .then(([data, count]) => {
        if (!active) return;
        setInbox(data);
        setUnread(count.unreadCount);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(errorMessage(err));
        if (err instanceof ApiClientError && err.status === 403) {
          setInbox(undefined);
          setUnread(0);
        }
      });
    return () => { active = false; };
  }, [page, revision]);

  const markRead = async (item?: DocumentNotification) => {
    if (saving) return false;
    if (item?.isRead) return true;
    setSaving(true);
    try {
      if (item) await notificationService.markAsRead(item.id);
      else await notificationService.markAllAsRead();
      if (!mounted.current) return false;
      refresh();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    inbox, unread, page, setPage, error, saving, refresh, markRead,
    loading: !error && inbox?.page.number !== page,
    connectionStatus,
  };
}
