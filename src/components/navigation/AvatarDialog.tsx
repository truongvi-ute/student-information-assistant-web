import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check } from "@/components/icons/hugeicons";
import { AccountDialog } from "@/components/shared/AccountDialog";
import { getInitials, UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/api-error";
import { avatarService } from "@/services/avatar.service";
import { authStorage } from "@/utils/auth-storage";
import { validateAvatar } from "@/validations/avatar.validation";

interface AvatarDialogProps {
  accountId: string;
  name: string;
  currentUrl?: string;
  loadFailed?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AvatarDialog({ accountId, name, currentUrl, loadFailed, onClose, onSaved }: AvatarDialogProps) {
  const arcId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{ file: File; url: string }>();
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function checkAccount() {
      if (authStorage.getAccountId() !== accountId) onClose();
    }
    window.addEventListener("storage", checkAccount);
    return () => window.removeEventListener("storage", checkAccount);
  }, [accountId, onClose]);

  useEffect(() => () => {
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  async function choose(file?: File) {
    if (!file) return;
    const problem = validateAvatar(file);
    setError(problem ?? "");
    if (problem) {
      setSelection(undefined);
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    setBusy(true);
    try {
      await image.decode();
      if (input.current) setSelection({ file, url });
      else URL.revokeObjectURL(url);
    } catch {
      URL.revokeObjectURL(url);
      setSelection(undefined);
      setError("Không đọc được ảnh. Vui lòng chọn ảnh khác.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (busy || (!removing && !selection)) return;
    setBusy(true);
    setError("");
    try {
      if (removing) await avatarService.remove(accountId);
      else if (selection) await avatarService.update(accountId, selection.file);
      if (authStorage.getAccountId() !== accountId) return onClose();
      onSaved(removing ? "Đã xóa ảnh đại diện." : "Đã cập nhật ảnh đại diện.");
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.error?.code === "ACCOUNT_CHANGED") return onClose();
      if (cause instanceof ApiClientError && [400, 413].includes(cause.status)) {
        setError("Ảnh không hợp lệ. Hãy chọn tệp JPG, JPEG hoặc PNG tối đa 2 MB.");
      } else {
        setError(removing ? "Chưa thể xóa ảnh. Vui lòng thử lại." : "Chưa thể lưu ảnh. Vui lòng thử lại.");
      }
      setBusy(false);
    }
  }

  const editing = removing || !!selection;
  const title = removing ? "Xóa ảnh đại diện?" : selection ? "Xem trước ảnh" : "Ảnh đại diện";
  const pickLabel = currentUrl ? "Thay ảnh" : "Chọn ảnh";
  const openPicker = () => input.current?.click();

  return (
    <AccountDialog compact title={title} busy={busy} onClose={onClose}>
      <input ref={input} hidden type="file" accept=".jpg,.jpeg,.png" disabled={busy} onChange={(event) => {
        choose(event.target.files?.[0]);
        event.target.value = "";
      }} />
      <div className="flex items-center gap-[18px] sm:gap-[22px]">
        <div className="group relative size-[74px] shrink-0 sm:size-[84px]">
          <UserAvatar key={selection?.url ?? currentUrl} name={name} avatarUrl={removing ? undefined : selection?.url ?? currentUrl}
            className="size-full border-0 [&>span]:bg-[var(--accent-soft)] [&>span]:text-[26px] [&>span]:text-[var(--accent-800)] sm:[&>span]:text-[30px] motion-safe:[&>img]:animate-[doc-modal-backdrop-in_180ms_ease-out]" />
          <svg aria-hidden="true" viewBox="0 0 100 100" fill="none"
            className="pointer-events-none absolute -inset-[10%] size-[120%] motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-has-[button:hover]:rotate-6">
            <defs>
              <linearGradient id={arcId} x1="0%" y1="100%" x2="100%" y2="20%">
                <stop stopColor="#0E4DA4" stopOpacity="0" />
                <stop offset="0.5" stopColor="#1862C6" />
                <stop offset="1" stopColor="#2D7FF9" />
              </linearGradient>
            </defs>
            <path d="M3 50A47 47 0 0 1 85 18" stroke={`url(#${arcId})`} strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="85" cy="18" r="4.5" fill="#1862C6" stroke="white" strokeWidth="1.6" />
            <circle cx="85" cy="18" r="1.4" fill="white" />
          </svg>
          {!editing && (
            <button type="button" aria-label="Chọn tệp ảnh đại diện" disabled={busy} onClick={openPicker}
              className="absolute inset-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-700)]">
              <span className="absolute -right-[3px] -bottom-[3px] grid size-[34px] place-items-center rounded-full border-[3px] border-white bg-[var(--navy-900)] text-white motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-active:scale-95">
                <Camera className="size-[17px]" />
              </span>
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 pt-1.5">
          <h3 className="line-clamp-2 pr-6 text-[17px] leading-6 font-semibold tracking-tight wrap-anywhere sm:text-lg sm:leading-6">
            {editing ? title : name}
          </h3>
          <div className="mt-0.5 text-[13px] leading-[21px] text-[var(--ink-600)] sm:text-[14px]">
            {removing ? `Chữ “${getInitials(name)}” sẽ thay ảnh hiện tại.` : selection ? (
              <Button variant="link" className="-my-1 h-auto p-0 py-1 text-inherit" disabled={busy} onClick={openPicker}>
                Chọn ảnh khác
              </Button>
            ) : "JPG hoặc PNG · Tối đa 2 MB"}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 sm:mt-2 sm:gap-x-4">
            <Button variant="link" disabled={busy} onClick={editing ? save : openPicker}
              className={`h-11 rounded-sm px-0 text-[15px] font-semibold underline underline-offset-[6px] hover:decoration-current sm:h-10 ${
                removing ? "text-red-700 decoration-red-300" : "text-[var(--accent-800)] decoration-[#80A9DD]"
              }`}>
              {selection && !busy && <Check />}
              {busy ? "Đang xử lý…" : removing ? "Xóa ảnh" : selection ? "Lưu ảnh" : pickLabel}
            </Button>
            {(editing || currentUrl) && (
              <>
                <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border)]" />
                <Button variant="link" disabled={busy} onClick={editing ? onClose : () => {
                  setError("");
                  setRemoving(true);
                }} className={`h-11 rounded-sm px-0 text-[15px] sm:h-10 ${editing ? "text-[var(--ink-600)]" : "text-red-700"}`}>
                  {editing ? "Hủy" : "Xóa ảnh"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      {loadFailed && !selection && <p role="status" className="mt-2 text-sm">Chưa tải được ảnh hiện tại.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </AccountDialog>
  );
}
