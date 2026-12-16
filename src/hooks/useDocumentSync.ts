import { useEffect, useRef, useState } from "react";
import { useConsultation } from "@/contexts/ConsultationContext";

const INITIAL_SOCKET_WAIT_MS = 250;
const RETRY_DELAY_MS = 3000;
const POLL_INTERVAL_MS = 5000;
const SLOW_POLL_AFTER_MS = 60_000;
const SLOW_POLL_INTERVAL_MS = 15_000;

interface DocumentSyncOptions {
  hasProcessing: boolean;
  busy: boolean;
  fetchDocuments: (silent: boolean) => Promise<boolean>;
  fetchRequests: (silent: boolean) => Promise<boolean>;
}

export function useDocumentSync({
  hasProcessing,
  busy,
  fetchDocuments,
  fetchRequests,
}: DocumentSyncOptions) {
  const { subscribeSocketEvents, isTabVisible, connectionStatus } = useConsultation();
  const [initialLoadReady, setInitialLoadReady] = useState(connectionStatus !== "connecting");
  const [refreshRequested, setRefreshRequested] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingRetry, setPendingRetry] = useState<{ documents: boolean; requests: boolean } | null>(null);
  const processingSince = useRef<number | null>(null);

  useEffect(() => {
    // Chờ kết nối đầu tiên trong thời gian ngắn để tránh tải hai lần khi mở kho.
    const fallback = initialLoadReady
      ? undefined
      : window.setTimeout(() => setInitialLoadReady(true), INITIAL_SOCKET_WAIT_MS);
    const refresh = () => setRefreshRequested(true);
    const unsubscribe = subscribeSocketEvents({
      onNotification: refresh,
      onConnectionChange: (connected) => {
        if (!initialLoadReady) setInitialLoadReady(true);
        else if (connected) refresh();
      },
    });
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(fallback);
      unsubscribe();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [subscribeSocketEvents, initialLoadReady]);

  useEffect(() => {
    const now = Date.now();
    processingSince.current = hasProcessing ? (processingSince.current ?? now) : null;
    if (!isTabVisible || busy || syncing || (!refreshRequested && !pendingRetry && !hasProcessing)) return;

    // Thông báo mới luôn ưu tiên tải cả hai danh sách thay cho lần thử lại đang chờ.
    const retry = refreshRequested ? null : pendingRetry;
    const slow = processingSince.current !== null && now - processingSince.current >= SLOW_POLL_AFTER_MS;
    const pollInterval = slow ? SLOW_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
    const delay = refreshRequested ? 150 : retry ? RETRY_DELAY_MS : pollInterval;

    const timer = window.setTimeout(async () => {
      setSyncing(true);
      setRefreshRequested(false);
      setPendingRetry(null);
      try {
        const [documentsOk, requestsOk] = await Promise.all([
          !retry || retry.documents ? fetchDocuments(true) : true,
          refreshRequested || retry?.requests ? fetchRequests(true) : true,
        ]);
        if (!retry && (!documentsOk || !requestsOk)) {
          setPendingRetry({ documents: !documentsOk, requests: !requestsOk });
        }
      } finally {
        setSyncing(false);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isTabVisible, busy, syncing, refreshRequested, pendingRetry, hasProcessing, fetchDocuments, fetchRequests]);

  return initialLoadReady;
}
