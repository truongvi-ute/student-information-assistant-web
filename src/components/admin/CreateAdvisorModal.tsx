import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, LockKeyhole } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api/api-error";
import { adminUserService } from "@/services/admin-user.service";
import { chatService } from "@/services/chat.service";
import type { CreateAdvisorRequest, CreateAdvisorResponse } from "@/types/admin";
import type { ChatDepartment } from "@/types/chat";
import { isValidEmail } from "@/validations/auth.validation";
import { AccountDialog } from "@/components/shared/AccountDialog";

interface CreateAdvisorModalProps {
  onClose: () => void;
  onCreated: (message: string, warning?: boolean) => void;
}

type FieldErrors = Partial<Record<keyof CreateAdvisorRequest, string>>;

function validateAdvisor(data: CreateAdvisorRequest) {
  const errors: FieldErrors = {};
  if (!data.fullName) errors.fullName = "Vui lòng nhập họ và tên.";
  if (!isValidEmail(data.email)) errors.email = "Vui lòng nhập email hợp lệ.";
  if (!data.departmentId) errors.departmentId = "Vui lòng chọn phòng ban.";
  if (data.phoneNumber && !/^[0-9]{10}$/.test(data.phoneNumber)) {
    errors.phoneNumber = "Số điện thoại phải có đúng 10 chữ số.";
  }
  return errors;
}

export function CreateAdvisorModal({ onClose, onCreated }: CreateAdvisorModalProps) {
  const [departments, setDepartments] = useState<ChatDepartment[] | null>(null);
  const [departmentError, setDepartmentError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreateAdvisorResponse | null>(null);
  const [canFinish, setCanFinish] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const submitting = useRef(false);
  const focusError = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!created) return;
    // Tránh lần nhấp thứ hai vào nút Tạo tài khoản đóng ngay phần bàn giao.
    const timer = window.setTimeout(() => setCanFinish(true), 350);
    return () => window.clearTimeout(timer);
  }, [created]);

  useEffect(() => {
    if (busy || !focusError.current) return;
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled');
    if (field) {
      focusError.current = false;
      field.focus({ preventScroll: true });
      field.closest("label")?.scrollIntoView({ block: "center" });
    }
  }, [errors, busy, departments]);

  useEffect(() => {
    let ignore = false;
    chatService.getDepartments().then((items) => {
      if (ignore) return;
      setDepartments(items);
      if (!items.length) setDepartmentError("Chưa có phòng ban đang hoạt động.");
    }).catch((err) => {
      if (ignore) return;
      setDepartmentError(err instanceof ApiClientError && err.status === 403
        ? "Bạn không có quyền xem phòng ban."
        : "Không tải được danh sách phòng ban.");
    });
    return () => { ignore = true; };
  }, [attempt]);

  const reloadDepartments = () => {
    setDepartments(null);
    setDepartmentError("");
    setAttempt((value) => value + 1);
  };

  const clearFieldError = (event: FormEvent<HTMLFormElement>) => {
    if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) return;
    const field = event.target.name as keyof CreateAdvisorRequest;
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  const warnMissingCredentials = () => {
    onCreated("Tài khoản đã được tạo nhưng thiếu thông tin đăng nhập. Vui lòng kiểm tra danh sách tài khoản.", true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || !departments?.length) return;

    const form = new FormData(event.currentTarget);
    const payload: CreateAdvisorRequest = {
      fullName: String(form.get("fullName")).trim(),
      email: String(form.get("email")).trim(),
      departmentId: String(form.get("departmentId") || ""),
      phoneNumber: String(form.get("phoneNumber")).trim() || null,
      note: String(form.get("note")).trim() || null,
    };
    const fieldErrors = validateAdvisor(payload);
    focusError.current = true;
    setErrors(fieldErrors);
    setError("");
    if (Object.keys(fieldErrors).length) return;

    submitting.current = true;
    setBusy(true);
    try {
      const advisor = await adminUserService.createAdvisor(payload);
      if (
        typeof advisor?.email !== "string" || !isValidEmail(advisor.email) ||
        typeof advisor.initialPassword !== "string" || !advisor.initialPassword.trim()
      ) {
        warnMissingCredentials();
        return;
      }
      setCreated(advisor);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 201) {
        warnMissingCredentials();
      } else if (err instanceof ApiClientError && err.status === 409) {
        setErrors({ email: "Email này đã được sử dụng." });
      } else if (err instanceof ApiClientError && err.status === 403) {
        setError("Bạn không có quyền tạo tài khoản tư vấn viên.");
      } else if (err instanceof ApiClientError && err.status === 400) {
        const message = err.message.toLowerCase();
        if (message.includes("department")) {
          setErrors({ departmentId: "Phòng ban không còn hoạt động. Vui lòng chọn lại." });
          reloadDepartments();
        } else if (message.includes("email")) {
          setErrors({ email: "Vui lòng nhập email hợp lệ." });
        } else if (message.includes("full name")) {
          setErrors({ fullName: "Vui lòng kiểm tra lại họ và tên." });
        } else if (message.includes("phone")) {
          setErrors({ phoneNumber: "Số điện thoại không hợp lệ." });
        } else {
          setError("Thông tin tài khoản không hợp lệ. Vui lòng kiểm tra lại.");
        }
      } else {
        setError("Chưa xác nhận được việc tạo tài khoản. Hãy kiểm tra lại trước khi gửi tiếp.");
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (created) {
    const finish = () => onCreated(`Đã tạo tài khoản tư vấn viên cho ${created.fullName}.`);
    const copyCredentials = async () => {
      try {
        await navigator.clipboard.writeText(`Email: ${created.email}\nMật khẩu ban đầu: ${created.initialPassword}`);
        setCopyStatus("copied");
      } catch {
        setCopyStatus("failed");
      }
    };

    return (
      <AccountDialog title="Đã tạo tài khoản" onClose={finish}>
        <p className="[overflow-wrap:anywhere]">
          Bàn giao cho <strong className="font-semibold">{created.fullName}</strong>
        </p>
        <dl className="my-4 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-slate-50 px-4">
          <div className="py-3">
            <dt className="text-sm text-[var(--ink-600)]">Email</dt>
            <dd translate="no" className="mt-1 select-all font-medium [overflow-wrap:anywhere]">{created.email}</dd>
          </div>
          <div className="py-3">
            <dt className="text-sm text-[var(--ink-600)]">Mật khẩu ban đầu</dt>
            <dd translate="no" className="mt-1 select-all font-mono text-base font-semibold [overflow-wrap:anywhere]">
              {created.initialPassword}
            </dd>
          </div>
        </dl>
        <p className="flex gap-2 text-sm leading-5 text-[var(--ink-600)]">
          <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Mật khẩu chỉ hiển thị lần này. Tư vấn viên phải đổi mật khẩu khi đăng nhập lần đầu.
        </p>
        {copyStatus === "failed" && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Không thể sao chép tự động. Hãy chọn từng thông tin ở trên và sao chép thủ công.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" autoFocus aria-live="polite" onClick={copyCredentials}>
            {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyStatus === "copied" ? "Đã sao chép" : "Sao chép thông tin"}
          </Button>
          <Button type="button" variant="ink" disabled={!canFinish} onClick={finish}>Hoàn tất</Button>
        </div>
      </AccountDialog>
    );
  }

  return (
    <AccountDialog title="Tạo tài khoản tư vấn viên" busy={busy} onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} onChange={clearFieldError} noValidate autoComplete="off">
        <fieldset disabled={busy} className="grid min-w-0 gap-4 [&_label]:grid [&_label]:gap-1.5 [&_input]:h-10 [&_input]:text-[15px]">
          <label>
            Họ và tên
            <Input name="fullName" required maxLength={150} aria-invalid={!!errors.fullName} />
            {errors.fullName && <FieldError message={errors.fullName} />}
          </label>
          <label>
            Email
            <Input name="email" type="email" required maxLength={255} aria-invalid={!!errors.email} />
            {errors.email && <FieldError message={errors.email} />}
          </label>
          <div>
            <label>
              Phòng ban
              <select
                name="departmentId"
                required
                disabled={!departments?.length}
                aria-invalid={!!errors.departmentId}
                className="h-10 w-full min-w-0 rounded-lg border border-[var(--border-strong)] bg-white px-3 disabled:bg-slate-50"
              >
                <option value="">{!departments && !departmentError ? "Đang tải…" : "Chọn phòng ban"}</option>
                {departments?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              {errors.departmentId && <FieldError message={errors.departmentId} />}
            </label>
            {departmentError && (
              <div role="alert" className="mt-1 text-sm text-red-700">
                {departmentError} <button type="button" onClick={reloadDepartments} className="underline">Tải lại</button>
              </div>
            )}
          </div>
          <label>
            Số điện thoại (tùy chọn)
            <Input name="phoneNumber" type="tel" inputMode="numeric" aria-invalid={!!errors.phoneNumber} />
            {errors.phoneNumber && <FieldError message={errors.phoneNumber} />}
          </label>
          <label>
            Ghi chú (tùy chọn)
            <Textarea name="note" rows={2} />
          </label>
        </fieldset>
        <p className="mt-3 text-sm text-[var(--ink-600)]">
          Mật khẩu sẽ được tạo tự động và chỉ hiển thị một lần.
        </p>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="ink" disabled={busy || !departments?.length}>
            {busy ? "Đang tạo…" : "Tạo tài khoản"}
          </Button>
        </div>
      </form>
    </AccountDialog>
  );
}

function FieldError({ message }: { message: string }) {
  return <span role="alert" className="text-sm text-red-700">{message}</span>;
}
