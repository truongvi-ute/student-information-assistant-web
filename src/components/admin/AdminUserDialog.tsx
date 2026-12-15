import { useEffect, useRef, useState } from "react";
import { AccountDialog } from "@/components/shared/AccountDialog";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/api-error";
import { adminUserService } from "@/services/admin-user.service";
import type { ManagedUser } from "@/types/admin";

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
    <AccountDialog title="Hồ sơ người dùng" drawer onClose={onClose}>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!profile && !error && <p role="status">Đang tải hồ sơ…</p>}
      {profile && (
        <>
          <UserAvatar accountId={id} name={profile.fullName} size="xl" className="mb-3" />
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
    </AccountDialog>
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
    <AccountDialog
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
    </AccountDialog>
  );
}
