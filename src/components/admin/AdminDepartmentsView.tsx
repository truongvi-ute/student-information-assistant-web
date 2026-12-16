import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Edit3, Plus, Power, Search, Trash2, X } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { ApiClientError } from "@/lib/api/api-error";
import { adminCatalogService } from "@/services/admin-catalog.service";
import type { AdminPage, CategoryItem, CategoryStatus, CategoryTabKey } from "@/types/admin";
import { AdminCatalogDialog, type CatalogAction } from "./AdminCatalogDialog";

const updatedAtFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

const CATEGORY_TABS: {
  key: CategoryTabKey;
  label: string;
  singularLabel: string;
}[] = [
  { key: "MAJOR", label: "Ngành đào tạo", singularLabel: "ngành đào tạo" },
  { key: "EDUCATION_SYSTEM", label: "Hệ đào tạo", singularLabel: "hệ đào tạo" },
  { key: "COHORT", label: "Khóa đào tạo", singularLabel: "khóa đào tạo" },
  { key: "DEPARTMENT", label: "Phòng ban", singularLabel: "phòng ban" },
];

export function AdminDepartmentsView() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") {
    return <p role="alert">Bạn không có quyền quản lý danh mục đào tạo.</p>;
  }

  return <CatalogList key={user.id} />;
}

function CatalogList() {
  const [activeTab, setActiveTab] = useState<CategoryTabKey>("MAJOR");
  const [searchQuery, setSearchQuery] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<CategoryStatus | "">("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AdminPage<CategoryItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<{ message: string; warning: boolean } | null>(null);
  const [action, setAction] = useState<CatalogAction | null>(null);

  const currentTabConfig =
    CATEGORY_TABS.find((t) => t.key === activeTab) ?? CATEGORY_TABS[0];

  useEffect(() => {
    if (searchQuery.trim() === keyword) return;
    const timer = window.setTimeout(() => {
      setKeyword(searchQuery.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, keyword]);

  useEffect(() => {
    let ignore = false;
    async function loadCategories() {
      setLoading(true);
      setError("");
      try {
        const data = await adminCatalogService.search(activeTab, keyword, statusFilter, page);
        if (ignore) return;
        if (page > 0 && page >= data.page.totalPages) {
          setPage(Math.max(0, data.page.totalPages - 1));
          return;
        }
        setResult(data);
        setLoading(false);
      } catch (err) {
        if (ignore) return;
        setError(err instanceof ApiClientError && err.status === 403
          ? "Bạn không có quyền xem danh mục đào tạo."
          : "Không tải được danh sách. Vui lòng thử lại.");
        setLoading(false);
      }
    }
    void loadCategories();
    return () => { ignore = true; };
  }, [activeTab, keyword, statusFilter, page, revision]);

  function openDialog(next: CatalogAction) {
    setNotice(null);
    setAction(next);
  }

  function resetFilters() {
    setSearchQuery("");
    setKeyword("");
    setStatusFilter("");
    setPage(0);
  }

  function handleRefresh(message: string, warning = false) {
    if (action?.kind === "create") resetFilters();
    setAction(null);
    setNotice({ message, warning });
    setRevision((value) => value + 1);
  }

  const filtered = !!(keyword || statusFilter);
  const pagination = result?.page;
  const first = pagination ? pagination.number * pagination.size : 0;

  return (
    <section className="@container text-[var(--ink-950)]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="hidden font-display text-[22px] font-semibold tracking-tight @lg:block">
          Danh sách {currentTabConfig.singularLabel}
        </h2>
        <Button
          variant="ink"
          className="h-10 w-full px-3.5 text-[15px] @lg:h-9 @lg:w-auto"
          onClick={() => openDialog({ kind: "create" })}
        >
          <Plus /> Thêm {currentTabConfig.singularLabel}
        </Button>
      </div>

      <div className="mb-3 flex flex-col-reverse justify-between gap-3 @4xl:flex-row">
        <div role="group" aria-label="Nhóm danh mục" className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm @lg:flex">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={activeTab === tab.key}
              onClick={() => {
                if (activeTab === tab.key) return;
                setActiveTab(tab.key);
                setResult(null);
                setLoading(true);
                setNotice(null);
                resetFilters();
              }}
              className="min-h-8 flex-1 whitespace-nowrap rounded-md px-1 font-medium text-[var(--ink-600)] transition-colors hover:text-[var(--ink-950)] aria-pressed:bg-white aria-pressed:text-[var(--ink-950)] aria-pressed:shadow-sm @2xl:px-3"
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 gap-2">
          <div className="relative min-w-0 flex-1 @4xl:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-3 size-4 text-[var(--ink-600)]" />
            <Input
              type="search"
              value={searchQuery}
              placeholder="Tìm theo tên"
              aria-label="Tìm theo tên"
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 pl-8 pr-1 text-sm @sm:text-[15px]"
            />
          </div>
          <select
            aria-label="Trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as CategoryStatus | "");
              setPage(0);
            }}
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-white px-1.5 text-sm @sm:px-3 @sm:text-[15px]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang sử dụng</option>
            <option value="INACTIVE">Ngừng sử dụng</option>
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
        <div className="py-12 text-center text-[var(--ink-600)]" role="status">
          {filtered ? (
            <>
              <p>Không tìm thấy kết quả phù hợp.</p>
              <Button variant="link" onClick={resetFilters}>
                Đặt lại bộ lọc
              </Button>
            </>
          ) : (
            <p>Chưa có {currentTabConfig.singularLabel} nào. Chọn “Thêm {currentTabConfig.singularLabel}” để bắt đầu.</p>
          )}
        </div>
      ) : (
        <table aria-label={currentTabConfig.label} className="block w-full text-left text-[15px] @2xl:table @2xl:table-fixed">
          <thead className="sr-only text-sm text-[var(--ink-600)] @2xl:not-sr-only [&_th]:py-3 [&_th]:font-semibold">
            <tr className="border-b border-[var(--border)]">
              <th>Tên {currentTabConfig.singularLabel}</th>
              <th className="w-40">Trạng thái</th>
              <th className="w-40">Cập nhật</th>
              <th className="w-28"><span className="sr-only">Thao tác</span></th>
            </tr>
          </thead>
          <tbody className="block @2xl:table-row-group">
            {result.content.map((item) => {
              const active = item.status === "ACTIVE";
              const statusLabel = active ? "Ngừng sử dụng" : "Kích hoạt lại";
              return (
                <tr
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1 border-b border-slate-200/80 py-3 text-[var(--ink-600)] transition-colors hover:bg-slate-50 focus-within:bg-slate-50 @2xl:table-row"
                >
                  <td className="pr-2 @2xl:py-2.5">
                    <button
                      type="button"
                      onClick={() => openDialog({ kind: "rename", item })}
                      className="text-left font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere] hover:text-[var(--accent-700)] hover:underline"
                    >
                      {item.name}
                    </button>
                  </td>
                  <td className="row-start-2">
                    {active ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-800">
                        <span className="size-1.5 rounded-full bg-emerald-700" /> Đang sử dụng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-sm font-medium">
                        <span className="size-1.5 rounded-full bg-slate-500" /> Ngừng sử dụng
                      </span>
                    )}
                  </td>
                  <td className="row-start-3 text-sm @2xl:text-[15px]">
                    <span className="@2xl:hidden">Cập nhật </span>
                    <time dateTime={item.updatedAt}>{updatedAtFormat.format(new Date(item.updatedAt))}</time>
                  </td>
                  <td className="col-start-2 row-span-3 row-start-1 whitespace-nowrap text-right">
                    <Button variant="ghost" size="icon" onClick={() => openDialog({ kind: "rename", item })}
                      title="Sửa tên" aria-label={"Sửa tên " + item.name}>
                      <Edit3 />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openDialog({ kind: "status", item })}
                      title={statusLabel} aria-label={statusLabel + " " + item.name}>
                      <Power />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openDialog({ kind: "delete", item })}
                      title="Xóa" aria-label={"Xóa " + item.name} className="hover:bg-red-50 hover:text-red-700">
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {!loading && !error && pagination && result.content.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm text-[var(--ink-600)]">
          <span>{first + 1}–{first + result.content.length} trong {pagination.totalElements} mục</span>
          <nav aria-label="Phân trang" className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Trang trước" disabled={!page} onClick={() => setPage(page - 1)}>
              <ChevronLeft />
            </Button>
            <span>Trang {pagination.number + 1}/{pagination.totalPages}</span>
            <Button variant="outline" size="icon" aria-label="Trang sau" disabled={page + 1 >= pagination.totalPages} onClick={() => setPage(page + 1)}>
              <ChevronRight />
            </Button>
          </nav>
        </div>
      )}

      {action && (
        <AdminCatalogDialog
          type={activeTab}
          label={currentTabConfig.singularLabel}
          action={action}
          onClose={() => setAction(null)}
          onRefresh={handleRefresh}
        />
      )}
    </section>
  );
}
