import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api/api-error";
import { adminUserService } from "@/services/admin-user.service";
import { chatService } from "@/services/chat.service";
import type { CreateAdvisorRequest } from "@/types/admin";
import type { ChatDepartment } from "@/types/chat";
import { isValidEmail, validatePasswordPolicy } from "@/validations/auth.validation";
import { AccountDialog } from "@/components/shared/AccountDialog";

interface CreateAdvisorModalProps {
  onClose: () => void;
  onCreated: (message: string) => void;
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
  const passwordError = validatePasswordPolicy(data.initialPassword);
  if (passwordError) errors.initialPassword = passwordError;
  return errors;
}

export function CreateAdvisorModal({ onClose, onCreated }: CreateAdvisorModalProps) {
  const [departments, setDepartments] = useState<ChatDepartment[] | null>(null);
  const [departmentError, setDepartmentError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (busy) return;
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled');
    if (field) {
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || !departments?.length) return;

    const form = new FormData(event.currentTarget);
    const payload: CreateAdvisorRequest = {
      fullName: String(form.get("fullName")).trim(),
      email: String(form.get("email")).trim(),
      departmentId: String(form.get("departmentId") || ""),
      initialPassword: String(form.get("initialPassword")),
      phoneNumber: String(form.get("phoneNumber")).trim() || null,
      note: String(form.get("note")).trim() || null,
    };
    const fieldErrors = validateAdvisor(payload);
    setErrors(fieldErrors);
    setError("");
    if (Object.keys(fieldErrors).length) return;

    submitting.current = true;
    setBusy(true);
    try {
      const advisor = await adminUserService.createAdvisor(payload);
      onCreated(`Đã tạo tài khoản tư vấn viên cho ${advisor.fullName}.`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrors({ email: "Email này đã được sử dụng." });
      } else if (err instanceof ApiClientError && err.status === 403) {
        setError("Bạn không có quyền tạo tài khoản tư vấn viên.");
      } else if (err instanceof ApiClientError && err.status === 400) {
        const message = err.message.toLowerCase();
        if (message.includes("department")) {
          setErrors({ departmentId: "Phòng ban không còn hoạt động. Vui lòng chọn lại." });
          reloadDepartments();
        } else if (message.includes("password")) {
          setErrors({
            initialPassword: message.includes("byte")
              ? "Mật khẩu tạm không được vượt quá 72 byte UTF-8."
              : "Mật khẩu tạm không hợp lệ.",
          });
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

  return (
    <AccountDialog title="Tạo tài khoản tư vấn viên" busy={busy} onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate autoComplete="off">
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
            Mật khẩu tạm
            <Input name="initialPassword" type="password" required autoComplete="new-password"
              placeholder="Ít nhất 6 ký tự, gồm chữ và số" aria-invalid={!!errors.initialPassword} />
            {errors.initialPassword && <FieldError message={errors.initialPassword} />}
            <span className="text-sm text-[var(--ink-600)]">Tư vấn viên phải đổi mật khẩu khi đăng nhập lần đầu.</span>
          </label>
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
