import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/api-error";
import { adminUserService } from "@/services/admin-user.service";
import type { ManagedUser } from "@/types/admin";

interface DialogProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  drawer?: boolean;
}

export function AdminUserDialog({ title, children, onClose, busy, drawer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="user-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className={`w-full bg-white text-[var(--ink-950)] shadow-xl backdrop:bg-slate-950/30 motion-safe:animate-[doc-modal-panel-in_160ms_ease-out] ${
        drawer
          ? "my-0 ml-auto mr-0 h-dvh max-h-dvh max-w-md"
          : "m-auto max-h-[90dvh] max-w-[min(30rem,92vw)] rounded-2xl"
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-4">
        <h2 id="user-dialog-title" className="font-display text-lg font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={onClose} aria-label="Đóng">
          <X className="size-5" />
        </Button>
      </div>
      <div className="p-5 text-[15px]">{children}</div>
    </dialog>
  );
}

export function UserProfileDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const [profile, setProfile] = useState<ManagedUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    adminUserService.getUser(id).then((user) => {
      if (!ignore) setProfile(user);
    }).catch((err) => {
      if (ignore) return;
      if (err instanceof ApiClientError && err.status === 403) {
        setError("Bạn không có quyền xem hồ sơ này.");
      } else if (err instanceof ApiClientError && err.status === 404) {
        setError("Tài khoản không còn tồn tại.");
      } else {
        setError("Không tải được hồ sơ. Vui lòng mở lại sau.");
      }
    });
    return () => { ignore = true; };
  }, [id]);

  return (
    <AdminUserDialog title="Hồ sơ người dùng" drawer onClose={onClose}>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!profile && !error && <p role="status">Đang tải hồ sơ…</p>}
      {profile && (
        <>
          <h3 className="text-xl font-semibold [overflow-wrap:anywhere]">{profile.fullName}</h3>
          <p className="text-[var(--ink-600)] [overflow-wrap:anywhere]">{profile.email}</p>
          <dl className="mt-5 divide-y divide-[var(--border)]">
            <ProfileField label="Vai trò" value={profile.role === "STUDENT" ? "Sinh viên" : "Tư vấn viên"} />
            <ProfileField label="Trạng thái" value={profile.status === "ACTIVE" ? "Hoạt động" : "Đã khóa"} />
            <ProfileField label="Ngày tạo" value={new Date(profile.createdAt).toLocaleDateString("vi-VN")} />
            {profile.role === "STUDENT" ? (
              <>
                <ProfileField label="Ngành học" value={profile.majorName} />
                <ProfileField label="Hệ đào tạo" value={profile.educationSystemName} />
                <ProfileField label="Khóa học" value={profile.cohortName} />
              </>
            ) : (
              <>
                <ProfileField label="Phòng ban" value={profile.departmentName} />
                <ProfileField label="Số điện thoại" value={profile.phoneNumber} />
                <ProfileField label="Ghi chú" value={profile.note} />
              </>
            )}
          </dl>
          {profile.mustChangePassword && (
            <p className="mt-4 rounded-lg bg-[var(--surface-soft)] p-3">Cần đổi mật khẩu khi đăng nhập lần đầu.</p>
          )}
        </>
      )}
    </AdminUserDialog>
  );
}

function ProfileField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="grid grid-cols-[38%_1fr] gap-2 py-3">
      <dt className="text-[var(--ink-600)]">{label}</dt>
      <dd className="whitespace-pre-wrap font-medium [overflow-wrap:anywhere]">{value || "Chưa cập nhật"}</dd>
    </div>
  );
}

interface StatusDialogProps {
  user: ManagedUser;
  onClose: () => void;
  onRefresh: (message: string, warning?: boolean) => void;
}

export function UserStatusDialog({ user, onClose, onRefresh }: StatusDialogProps) {
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [retry, setRetry] = useState(false);
  const [error, setError] = useState("");
  const blocking = user.status === "ACTIVE";
  const action = blocking ? "Khóa" : "Mở khóa";
  const retryLabel = blocking ? "Thử lại" : "Thử mở khóa lại";

  const checkBlockedStatus = async () => {
    try {
      const current = await adminUserService.getUser(user.id);
      if (current.status === "BLOCKED") {
        setRetry(true);
      } else {
        onRefresh(`Tài khoản ${current.fullName} đã được mở khóa. Không cần thử lại.`, true);
      }
    } catch {
      onRefresh("Chưa xác minh được trạng thái sau lỗi thu hồi phiên. Vui lòng kiểm tra lại.", true);
    }
  };

  const handleConfirm = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = retry && blocking
        ? await adminUserService.retryRevocation(user.id)
        : await adminUserService.updateStatus(user.id, blocking ? "BLOCKED" : "ACTIVE");
      if (retry && blocking && updated.status === "BLOCKED") {
        onRefresh(`Đã thu hồi phiên đăng nhập cũ của ${updated.fullName}. Tài khoản vẫn bị khóa.`);
        return;
      }
      const status = updated.status === "BLOCKED" ? "đã khóa" : "đang hoạt động";
      onRefresh(`Tài khoản ${updated.fullName} hiện ${status}.`, blocking && updated.status === "ACTIVE");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 503) {
        if (err.message.startsWith("Account remains blocked")) {
          await checkBlockedStatus();
        } else {
          onRefresh("Dịch vụ tạm thời gián đoạn. Vui lòng kiểm tra lại trạng thái tài khoản.", true);
        }
      } else if (err instanceof ApiClientError && err.status === 403) {
        setError("Bạn không có quyền thay đổi trạng thái tài khoản này.");
      } else if (err instanceof ApiClientError && err.status === 404) {
        onRefresh("Tài khoản không còn tồn tại.", true);
      } else {
        onRefresh("Chưa xác nhận được kết quả. Vui lòng kiểm tra lại trạng thái tài khoản.", true);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (retry) {
      onRefresh(`Chưa xác nhận được kết quả thu hồi phiên đăng nhập của ${user.fullName}. Vui lòng kiểm tra lại trạng thái tài khoản.`, true);
    } else {
      onClose();
    }
  };

  return (
    <AdminUserDialog
      title={retry ? "Chưa thu hồi hết phiên đăng nhập" : `${action} tài khoản?`}
      busy={busy}
      onClose={handleClose}
    >
      <p className="font-semibold [overflow-wrap:anywhere]">{user.fullName}</p>
      <p className="text-[var(--ink-600)] [overflow-wrap:anywhere]">{user.email}</p>
      {retry ? (
        <p role="alert" className="mt-4 text-amber-900">
          {blocking
            ? "Thử lại để kết thúc các phiên cũ."
            : "Cần kết thúc các phiên cũ trước khi mở khóa."}
        </p>
      ) : (
        <p className="mt-4">
          {blocking
            ? "Người dùng sẽ mất quyền truy cập và các phiên đăng nhập hiện tại sẽ kết thúc."
            : "Người dùng có thể đăng nhập lại để sử dụng hệ thống."}
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={handleClose}>{retry ? "Đóng" : "Hủy"}</Button>
        <Button variant={blocking && !retry ? "destructive" : "default"} disabled={busy} onClick={handleConfirm}>
          {busy ? "Đang xử lý…" : retry ? retryLabel : `${action} tài khoản`}
        </Button>
      </div>
    </AdminUserDialog>
  );
}
