import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  MoreHorizontal,
  Plus,
  Search,
  Unlock,
  User,
  X,
} from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { ApiClientError } from "@/lib/api/api-error";
import { adminUserService } from "@/services/admin-user.service";
import type { AccountStatusType, ManagedUser, ManagedUserPage, UserRoleType } from "@/types/admin";
import { UserProfileDrawer, UserStatusDialog } from "./AdminUserDialog";
import { CreateAdvisorModal } from "./CreateAdvisorModal";

const roles = [
  { value: "", label: "Tất cả" },
  { value: "STUDENT", label: "Sinh viên" },
  { value: "ADVISOR", label: "Tư vấn viên" },
] as const;

export function AdminUsersView() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") {
    return <p role="alert">Bạn không có quyền quản lý người dùng.</p>;
  }

  return <UserList />;
}

function UserList() {
  const [search, setSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [role, setRole] = useState<UserRoleType | "">("");
  const [status, setStatus] = useState<AccountStatusType | "">("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<ManagedUserPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<{ message: string; warning: boolean } | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<ManagedUser | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const returnToUser = useRef<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (search.trim() === keyword) return;
    const timer = window.setTimeout(() => {
      setKeyword(search.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, keyword]);

  useEffect(() => {
    let ignore = false;
    const loadUsers = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await adminUserService.searchUsers(keyword, role, status, page);
        if (ignore) return;
        if (page > 0 && page >= data.page.totalPages) {
          setPage(Math.max(0, data.page.totalPages - 1));
          return;
        }
        setResult(data);
      } catch (err) {
        if (ignore) return;
        if (err instanceof ApiClientError && err.status === 403) {
          setResult(null);
          setError("Bạn không có quyền xem danh sách người dùng.");
        } else {
          setError("Không tải được danh sách tài khoản.");
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    void loadUsers();
    return () => { ignore = true; };
  }, [keyword, role, status, page, revision]);

  useEffect(() => {
    if (!returnToUser.current || loading) return;
    const trigger = document.getElementById(`user-actions-${returnToUser.current}`);
    if (document.activeElement === document.body) {
      (trigger ?? searchInput.current)?.focus();
    }
    returnToUser.current = null;
  }, [loading, result, error]);

  const handleRefresh = (message: string, warning = false) => {
    returnToUser.current = confirmUser?.id ?? null;
    setIsCreating(false);
    setConfirmUser(null);
    setNotice({ message, warning });
    setRevision((value) => value + 1);
  };

  const pagination = result?.page;
  const first = pagination ? pagination.number * pagination.size : 0;
  const start = pagination ? Math.max(0, Math.min(page - 1, pagination.totalPages - 4)) : 0;
  const filtered = !!(keyword || role || status);

  return (
    <section className="@container text-[var(--ink-950)]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="hidden font-display text-[22px] font-semibold tracking-tight @lg:block">
          Danh sách tài khoản
        </h2>
        <Button
          className="h-10 w-full bg-[var(--ink-950)] px-3.5 text-[15px] hover:bg-[var(--ink-800)] active:bg-[var(--navy-950)] @lg:h-9 @lg:w-auto"
          onClick={() => setIsCreating(true)}
        >
          <Plus /> Thêm tư vấn viên
        </Button>
      </div>

      <div className="mb-3 flex flex-col-reverse justify-between gap-3 @2xl:flex-row">
        <div role="group" aria-label="Vai trò" className="flex rounded-lg bg-slate-100 p-1 text-sm">
          {roles.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={role === item.value}
              onClick={() => {
                setRole(item.value);
                setPage(0);
              }}
              className="min-h-8 flex-1 whitespace-nowrap rounded-md px-1 font-medium text-[var(--ink-600)] transition-colors hover:text-[var(--ink-950)] aria-pressed:bg-white aria-pressed:text-[var(--ink-950)] aria-pressed:shadow-sm @sm:px-4"
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 gap-2">
          <div className="relative min-w-0 flex-1 @2xl:w-60">
            <Search className="absolute left-2.5 top-3 size-4 text-[var(--ink-600)]" />
            <Input
              ref={searchInput}
              type="search"
              value={search}
              placeholder="Tìm họ tên hoặc email"
              aria-label="Tìm họ tên hoặc email"
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 pl-8 pr-1 text-sm @sm:text-[15px]"
            />
          </div>
          <select
            aria-label="Trạng thái"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AccountStatusType | "");
              setPage(0);
            }}
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-white px-1.5 text-sm @sm:px-3 @sm:text-[15px]"
          >
            <option value="">Trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="BLOCKED">Đã khóa</option>
          </select>
        </div>
      </div>

      {notice && (
        <div
          role={notice.warning ? "alert" : "status"}
          className={`mb-3 flex items-center justify-between gap-2 rounded-lg px-3 py-1 text-[15px] ${
            notice.warning ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-800"
          }`}
        >
          <span className="[overflow-wrap:anywhere]">{notice.message}</span>
          <Button variant="ghost" size="icon" aria-label="Đóng thông báo" onClick={() => setNotice(null)}>
            <X />
          </Button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Đang tải danh sách" className="space-y-3 py-5">
          {[1, 2, 3, 4, 5].map((row) => <Skeleton key={row} className="h-12 motion-reduce:animate-none" />)}
        </div>
      ) : error ? (
        <div role="alert" className="py-8 text-center text-red-700">
          {error}
          <Button variant="link" onClick={() => setRevision((value) => value + 1)}>Thử lại</Button>
        </div>
      ) : !result?.content.length ? (
        <p className="py-12 text-center text-[var(--ink-600)]" role="status">
          {filtered ? "Không tìm thấy tài khoản phù hợp." : "Chưa có tài khoản sinh viên hoặc tư vấn viên."}
        </p>
      ) : (
        <>
          <table aria-label="Danh sách tài khoản" className="block w-full text-left text-[15px] @2xl:table @2xl:table-fixed">
            <thead className="sr-only text-sm text-[var(--ink-600)] @2xl:not-sr-only [&_th]:py-3 [&_th]:font-semibold">
              <tr className="border-b border-[var(--border)]">
                <th className="w-[32%]">Người dùng</th>
                <th className="w-[15%]">Vai trò</th>
                <th>Ngành học / Đơn vị</th>
                <th className="w-28 @4xl:w-[15%]">Trạng thái</th>
                <th className="hidden w-[12%] @4xl:table-cell">Ngày tạo</th>
                <th className="w-10"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="block @2xl:table-row-group">
              {result.content.map((item) => (
                <tr
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_36px] items-center border-b border-slate-200/80 py-3 text-[var(--ink-600)] transition-colors hover:bg-slate-50 focus-within:bg-slate-50 @2xl:table-row"
                >
                  <td className="pr-2 @max-xs:col-span-2 @2xl:py-2.5">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-sm font-semibold text-[var(--accent-700)] @4xl:flex">
                        {item.fullName.trim().split(/\s+/).slice(-2).map((word) => word[0]).join("").toUpperCase()}
                      </span>
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <button type="button" onClick={() => setProfileId(item.id)}
                          className="text-left font-semibold text-[var(--ink-950)] hover:text-[var(--accent-700)] hover:underline">
                          {item.fullName}
                        </button>
                        <p className="text-sm">{item.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="col-start-1 row-start-2 text-sm @2xl:text-[15px]">
                    {item.role === "STUDENT" ? "Sinh viên" : "Tư vấn viên"}
                  </td>
                  <td className="hidden pr-3 [overflow-wrap:anywhere] @2xl:table-cell">
                    {(item.role === "STUDENT" ? item.majorName : item.departmentName) || "—"}
                  </td>
                  <td className="col-start-2 row-span-2 row-start-1 @max-xs:row-span-1 @max-xs:row-start-2">
                    {item.status === "ACTIVE" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-800">
                        <span className="size-1.5 rounded-full bg-emerald-700" /> Hoạt động
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-sm font-medium">
                        <Lock className="size-3.5" /> Đã khóa
                      </span>
                    )}
                  </td>
                  <td className="hidden @4xl:table-cell">{new Date(item.createdAt).toLocaleDateString("vi-VN")}</td>
                  <td className="col-start-3 row-span-2 row-start-1">
                    <UserActions user={item} onView={() => setProfileId(item.id)} onToggle={() => setConfirmUser(item)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pagination && (
            <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm text-[var(--ink-600)]">
              <span>{first + 1}–{first + result.content.length} trong {pagination.totalElements} tài khoản</span>
              <nav aria-label="Phân trang" className="flex gap-1">
                <Button variant="outline" size="icon" aria-label="Trang trước" disabled={!page} onClick={() => setPage(page - 1)}>
                  <ChevronLeft />
                </Button>
                {Array.from({ length: Math.min(4, pagination.totalPages) }, (_, index) => start + index).map((number) => (
                  <Button
                    key={number}
                    variant={page === number ? "secondary" : "ghost"}
                    size="icon"
                    aria-current={page === number ? "page" : undefined}
                    onClick={() => setPage(number)}
                  >
                    {number + 1}
                  </Button>
                ))}
                <Button variant="outline" size="icon" aria-label="Trang sau" disabled={page + 1 >= pagination.totalPages} onClick={() => setPage(page + 1)}>
                  <ChevronRight />
                </Button>
              </nav>
            </div>
          )}
        </>
      )}

      {profileId && <UserProfileDrawer id={profileId} onClose={() => setProfileId(null)} />}
      {confirmUser && <UserStatusDialog user={confirmUser} onClose={() => setConfirmUser(null)} onRefresh={handleRefresh} />}
      {isCreating && <CreateAdvisorModal onClose={() => setIsCreating(false)} onCreated={handleRefresh} />}
    </section>
  );
}

function UserActions({ user, onView, onToggle }: { user: ManagedUser; onView: () => void; onToggle: () => void }) {
  const [position, setPosition] = useState<"above" | "below" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const blocking = user.status === "ACTIVE";

  const closeMenu = () => {
    setPosition(null);
    trigger.current?.focus();
  };

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPosition(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenu();
      }}
    >
      <Button
        ref={trigger}
        id={`user-actions-${user.id}`}
        variant="ghost"
        size="icon"
        aria-label={`Thao tác với ${user.fullName}`}
        aria-expanded={!!position}
        onClick={(event) => {
          event.currentTarget.focus();
          const spaceBelow = window.innerHeight - event.currentTarget.getBoundingClientRect().bottom;
          setPosition(position ? null : spaceBelow < 110 ? "above" : "below");
        }}
      >
        <MoreHorizontal />
      </Button>
      {position && (
        <div className={`absolute right-0 z-10 w-48 rounded-xl border border-[var(--border)] bg-white p-1 shadow-lg ${
          position === "above" ? "bottom-full" : "top-full"
        }`}>
          <Button variant="ghost" className="w-full justify-start text-[15px]" onClick={() => { closeMenu(); onView(); }}>
            <User /> Xem hồ sơ
          </Button>
          <hr className="my-1 border-[var(--border)]" />
          <Button
            variant="ghost"
            onClick={() => { closeMenu(); onToggle(); }}
            className={`w-full justify-start text-[15px] ${blocking ? "text-red-700 hover:bg-red-50 hover:text-red-800" : ""}`}
          >
            {blocking ? <Lock /> : <Unlock />}
            {blocking ? "Khóa tài khoản" : "Mở khóa tài khoản"}
          </Button>
        </div>
      )}
    </div>
  );
}
