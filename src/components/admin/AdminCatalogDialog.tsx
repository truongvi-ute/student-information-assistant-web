import { useRef, useState, type FormEvent } from "react";
import { AccountDialog } from "@/components/shared/AccountDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api/api-error";
import { adminCatalogService } from "@/services/admin-catalog.service";
import type { CategoryItem, CategoryTabKey } from "@/types/admin";

export type CatalogAction =
  | { kind: "create" }
  | { kind: "rename" | "status" | "delete"; item: CategoryItem };

interface Props {
  type: CategoryTabKey;
  label: string;
  action: CatalogAction;
  onClose: () => void;
  onRefresh: (message: string, warning?: boolean) => void;
}

export function AdminCatalogDialog({ type, label, action, onClose, onRefresh }: Props) {
  const [name, setName] = useState(action.kind === "rename" ? action.item.name : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const limit = type === "COHORT" ? 100 : 150;
  const editing = action.kind === "create" || action.kind === "rename";
  const deleting = action.kind === "delete";
  const deactivating = action.kind === "status" && action.item.status === "ACTIVE";
  const verb = deleting ? "Xóa" : deactivating ? "Ngừng sử dụng" : "Kích hoạt lại";
  const title = editing
    ? (action.kind === "create" ? "Thêm " : "Sửa tên ") + label
    : `${verb} ${label}?`;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const value = name.replace(/[\p{Zs}\u200B\uFEFF]/gu, " ").trim();
    if (editing) {
      if (!value) return setError(`Vui lòng nhập tên ${label}.`);
      if (Array.from(value).length > limit) return setError(`Tên ${label} không được vượt quá ${limit} ký tự.`);
      if (/\p{Cc}/u.test(value)) return setError("Tên chứa ký tự không hợp lệ. Vui lòng kiểm tra lại.");
    }

    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      switch (action.kind) {
        case "create":
          await adminCatalogService.create(type, value);
          onRefresh(`Đã thêm ${label} “${value}”.`);
          break;
        case "rename":
          await adminCatalogService.rename(type, action.item.id, value);
          onRefresh(`Đã đổi tên ${label} thành “${value}”.`);
          break;
        case "status":
          await adminCatalogService.updateStatus(type, action.item.id, deactivating ? "INACTIVE" : "ACTIVE");
          onRefresh(`Đã ${verb.toLowerCase()} ${label} “${action.item.name}”.`);
          break;
        case "delete":
          await adminCatalogService.remove(type, action.item.id);
          onRefresh(`Đã xóa ${label} “${action.item.name}”.`);
          break;
      }
    } catch (err) {
      const status = err instanceof ApiClientError ? err.status : 0;
      if (status === 404) {
        onRefresh("Mục này không còn tồn tại. Vui lòng kiểm tra lại danh sách.", true);
      } else if (status === 409 && deleting) {
        setError(action.item.status === "ACTIVE"
          ? "Đã có hồ sơ sử dụng mục này. Hãy chọn “Ngừng sử dụng” thay vì xóa."
          : "Mục này đã ngừng sử dụng và vẫn liên kết với hồ sơ nên không thể xóa.");
      } else if (status === 409 && editing) {
        setError(`Tên ${label} này đã tồn tại. Vui lòng chọn tên khác.`);
      } else if (status === 403) {
        setError("Bạn không có quyền thực hiện thao tác này.");
      } else if (status === 400 && editing) {
        setError(`Tên ${label} không hợp lệ. Vui lòng kiểm tra lại.`);
      } else {
        setError("Không thể hoàn tất thao tác. Vui lòng thử lại.");
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AccountDialog title={title} busy={busy} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit}>
        {editing ? (
          <>
            <label htmlFor="category-name" className="mb-1.5 block font-medium">
              Tên {label} <span className="text-red-700">*</span>
            </label>
            <Input
              id="category-name"
              autoFocus
              required
              disabled={busy}
              value={name}
              onChange={(event) => { setName(event.target.value); setError(""); }}
              aria-invalid={!!error}
              aria-describedby={error ? "category-error" : "category-limit"}
              className="h-10 text-[15px]"
            />
            {!error && <p id="category-limit" className="mt-1 text-sm text-[var(--ink-600)]">Tối đa {limit} ký tự.</p>}
          </>
        ) : (
          <>
            <p className="font-semibold [overflow-wrap:anywhere]">{action.item.name}</p>
            <p className="mt-3 text-[var(--ink-600)]">
              {deleting
                ? "Chỉ có thể xóa mục chưa được hồ sơ nào sử dụng. Thao tác này không thể hoàn tác."
                : deactivating
                  ? "Mục này sẽ ẩn khỏi các lựa chọn mới. Hồ sơ đã liên kết vẫn giữ nguyên thông tin."
                  : "Mục này sẽ xuất hiện trở lại trong danh sách lựa chọn."}
            </p>
          </>
        )}
        {error && <p id="category-error" role="alert" className="mt-2 text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant={deleting ? "destructive" : "ink"} disabled={busy}>
            {busy ? "Đang xử lý…" : action.kind === "create" ? "Thêm" : action.kind === "rename" ? "Lưu thay đổi" : verb}
          </Button>
        </div>
      </form>
    </AccountDialog>
  );
}
