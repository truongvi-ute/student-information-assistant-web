import { useState, useMemo, type FormEvent } from "react";
import { Plus, Search, Edit3, Power, ShieldAlert } from "@/components/icons/hugeicons";
import { AccountDialog } from "@/components/shared/AccountDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import type {
  CategoryItem,
  CategoryTabKey,
  CategoryStatus,
} from "@/types/admin";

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

const INITIAL_CATEGORIES: CategoryItem[] = [];

export function AdminDepartmentsView() {
  const { user } = useAuth();
  const [items, setItems] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [activeTab, setActiveTab] = useState<CategoryTabKey>("MAJOR");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CategoryStatus>("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CategoryItem | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [formError, setFormError] = useState("");

  const currentTabConfig =
    CATEGORY_TABS.find((t) => t.key === activeTab) ?? CATEGORY_TABS[0];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchTab = item.categoryType === activeTab;
      const matchSearch = !q || item.name.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" || item.status === statusFilter;
      return matchTab && matchSearch && matchStatus;
    });
  }, [items, activeTab, searchQuery, statusFilter]);

  if (user && user.role !== "ADMIN") {
    return (
      <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-6 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-[#B91C1C]" />
        <h2 className="mt-3 text-lg font-semibold text-[#B91C1C]">
          Không có quyền truy cập
        </h2>
        <p className="mt-1 text-sm text-[#7F1D1D]">
          Chức năng quản lý danh mục đào tạo chỉ dành cho Quản trị viên (ADMIN).
        </p>
      </div>
    );
  }

  const openAddModal = () => {
    setEditingItem(null);
    setNameInput("");
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: CategoryItem) => {
    setEditingItem(item);
    setNameInput(item.name);
    setFormError("");
    setIsModalOpen(true);
  };

  const handleSaveCategory = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    const cleanName = nameInput.trim();
    if (!cleanName) {
      setFormError(`Vui lòng nhập tên ${currentTabConfig.singularLabel}.`);
      return;
    }

    const isDuplicate = items.some(
      (i) =>
        i.categoryType === activeTab &&
        i.name.toLowerCase() === cleanName.toLowerCase() &&
        i.id !== editingItem?.id
    );

    if (isDuplicate) {
      setFormError(`Tên ${currentTabConfig.singularLabel} này đã tồn tại.`);
      return;
    }

    const today = new Date().toLocaleDateString("vi-VN");

    if (editingItem) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === editingItem.id
            ? { ...i, name: cleanName, updatedAt: today }
            : i
        )
      );
    } else {
      const created: CategoryItem = {
        id: `${activeTab.slice(0, 3)}-${Date.now().toString().slice(-3)}`,
        categoryType: activeTab,
        name: cleanName,
        status: "ACTIVE",
        createdAt: today,
        updatedAt: today,
      };
      setItems((prev) => [created, ...prev]);
    }

    setIsModalOpen(false);
  };

  const handleToggleStatus = (target: CategoryItem) => {
    const today = new Date().toLocaleDateString("vi-VN");
    setItems((prev) =>
      prev.map((i) =>
        i.id === target.id
          ? {
              ...i,
              status: i.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
              updatedAt: today,
            }
          : i
      )
    );
  };

  const filtered = !!searchQuery.trim() || statusFilter !== "ALL";
  const maxLength = activeTab === "COHORT" ? 100 : 150;

  return (
    <section className="@container text-[var(--ink-950)]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="hidden font-display text-[22px] font-semibold tracking-tight @lg:block">
          Danh sách {currentTabConfig.singularLabel}
        </h2>
        <Button
          variant="ink"
          className="h-10 w-full px-3.5 text-[15px] @lg:h-9 @lg:w-auto"
          onClick={openAddModal}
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
                setActiveTab(tab.key);
                setSearchQuery("");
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
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | CategoryStatus)}
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-white px-1.5 text-sm @sm:px-3 @sm:text-[15px]"
          >
            <option value="ALL">Trạng thái</option>
            <option value="ACTIVE">Đang sử dụng</option>
            <option value="INACTIVE">Ngừng sử dụng</option>
          </select>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-12 text-center text-[var(--ink-600)]" role="status">
          {filtered ? (
            <>
              <p>Không tìm thấy kết quả phù hợp.</p>
              <Button variant="link" onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
              }}>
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
              <th className="w-32">Cập nhật</th>
              <th className="w-20"><span className="sr-only">Thao tác</span></th>
            </tr>
          </thead>
          <tbody className="block @2xl:table-row-group">
            {filteredItems.map((item) => {
              const active = item.status === "ACTIVE";
              const action = active ? "Ngừng sử dụng" : "Kích hoạt lại";
              return (
                <tr
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1 border-b border-slate-200/80 py-3 text-[var(--ink-600)] transition-colors hover:bg-slate-50 focus-within:bg-slate-50 @2xl:table-row"
                >
                  <td className="pr-2 @2xl:py-2.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="text-left font-semibold text-[var(--ink-950)] [overflow-wrap:anywhere] hover:text-[var(--accent-700)] hover:underline"
                    >
                      {item.name}
                    </button>
                    <p className="text-sm">{item.id}</p>
                  </td>
                  <td>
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
                  <td className="text-sm @2xl:text-[15px]">
                    <span className="@2xl:hidden">Cập nhật </span>{item.updatedAt}
                  </td>
                  <td className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEditModal(item)}
                      title="Sửa tên" aria-label={"Sửa tên " + item.name}>
                      <Edit3 />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleToggleStatus(item)}
                      title={action} aria-label={action + " " + item.name}>
                      <Power />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {isModalOpen && (
        <AccountDialog
          title={(editingItem ? "Sửa tên " : "Thêm ") + currentTabConfig.singularLabel}
          onClose={() => setIsModalOpen(false)}
        >
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div>
              <label htmlFor="category-name" className="mb-1.5 block font-medium">
                Tên {currentTabConfig.singularLabel} <span className="text-red-700">*</span>
              </label>
              <Input
                id="category-name"
                autoFocus
                required
                maxLength={maxLength}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                aria-invalid={!!formError}
                aria-describedby={formError ? "category-error" : undefined}
                className="h-10 text-[15px]"
              />
              {formError && <p id="category-error" role="alert" className="mt-1 text-sm text-red-700">{formError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="submit" variant="ink">
                {editingItem ? "Lưu thay đổi" : "Thêm"}
              </Button>
            </div>
          </form>
        </AccountDialog>
      )}
    </section>
  );
}
