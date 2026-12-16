import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { avatarService } from "@/services/avatar.service";

const pending = new Map<string, Promise<Blob | null>>();

export function useAvatar(accountId?: string, revision = 0) {
  const { user, avatarRevision } = useAuth();
  const version = accountId === user?.id ? avatarRevision : revision;
  const key = user && accountId ? `${user.id}:${accountId}:${version}` : "";
  const [result, setResult] = useState<{ key: string; url?: string; failed?: boolean }>();

  useEffect(() => {
    if (!key || !accountId) return;
    let active = true;
    let request = pending.get(key);
    if (!request) {
      request = avatarService.get(accountId).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    let url: string | undefined;

    request.then((image) => {
      if (!active) return;
      if (image) url = URL.createObjectURL(image);
      setResult({ key, url });
    }).catch(() => {
      if (active) setResult({ key, failed: true });
    });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [accountId, key]);

  return result?.key === key ? result : undefined;
}
