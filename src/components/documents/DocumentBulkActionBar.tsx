import { useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Folder, FolderMinus, FolderPlus, Plus, X } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { flattenFolderTree } from "@/components/documents/documentOrganization";
import { FloatingPopover } from "@/components/documents/FloatingPopover";

export function DocumentBulkActionBar({
  selectedIds,
}: {
  selectedIds: string[];
}) {
  const {
    folderRoots,
    activeFolder,
    saving,
    changeFolder,
    createFolderAndAssign,
    clearSelection,
  } = useDocumentWorkspace();

  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [creatingName, setCreatingName] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  const folderBtnRef = useRef<HTMLButtonElement>(null);
  const flatFolders = useMemo(() => flattenFolderTree(folderRoots), [folderRoots]);

  if (selectedIds.length === 0) return null;

  async function handleAssignBulkFolder(targetFolderId: string) {
    setFolderMenuOpen(false);
    await changeFolder({
      action: "ADD",
      folderId: targetFolderId,
      documentIds: selectedIds,
    });
  }

  async function handleCreateBulkFolder(event: FormEvent) {
    event.preventDefault();
    const trimmed = creatingName.trim();
    if (!trimmed || saving) return;
    const ok = await createFolderAndAssign(trimmed, null, selectedIds);
    if (ok) {
      setCreatingName("");
      setShowCreateForm(false);
      setFolderMenuOpen(false);
    }
  }

  return (
    <div className="sticky bottom-3 z-30 mt-3 flex justify-center pointer-events-none">
      <div
        role="region"
        aria-label="Thanh thao tác hàng loạt"
        className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[#1E3A5F] bg-[#0B1F3F] px-3.5 py-2.5 text-[13px] text-white [box-shadow:var(--shadow-floating)]"
      >
        <span className="font-semibold tabular-nums">
          Đã chọn {selectedIds.length} tài liệu
        </span>

        <span className="hidden h-4 w-px bg-white/20 sm:inline-block" aria-hidden="true" />

        <button
          ref={folderBtnRef}
          type="button"
          disabled={saving}
          aria-expanded={folderMenuOpen}
          onClick={() => {
            setShowCreateForm(false);
            setCreatingName("");
            setFolderMenuOpen((prev) => !prev);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-white/12 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
        >
          <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Xếp vào thư mục</span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </button>

        {activeFolder && (
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void changeFolder({
                action: "REMOVE",
                folderId: activeFolder.id,
                documentIds: selectedIds,
              })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-white/12 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
          >
            <FolderMinus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="max-w-[160px] truncate">Gỡ khỏi “{activeFolder.name}”</span>
          </button>
        )}

        <button
          type="button"
          onClick={clearSelection}
          className="ml-1 inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-[12px] text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Bỏ chọn</span>
        </button>
      </div>

      {/* Popover: Xếp vào thư mục */}
      <FloatingPopover
        open={folderMenuOpen}
        anchorRef={folderBtnRef}
        onClose={() => setFolderMenuOpen(false)}
        align="left"
        widthClass="w-64"
        ariaLabel="Chọn thư mục đích"
      >
        <div className="p-2 text-[12.5px]">
          <p className="px-1.5 pb-1 text-[11.5px] font-semibold text-[var(--ink-subtle)]">
            Thêm {selectedIds.length} tài liệu vào
          </p>
          {flatFolders.length === 0 ? (
            <p className="px-1.5 py-2 text-[12px] text-[var(--ink-subtle)]">
              Chưa có thư mục chung.
            </p>
          ) : (
            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {flatFolders.map(({ folder, depth, pathText }) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    disabled={saving}
                    title={pathText}
                    style={{ paddingLeft: `${8 + (depth - 1) * 14}px` }}
                    onClick={() => void handleAssignBulkFolder(folder.id)}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-xs)] py-1.5 pr-2 text-left hover:bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-1.5 border-t border-[var(--border-row)] pt-1.5">
            {!showCreateForm ? (
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="flex w-full items-center gap-1.5 rounded-[var(--radius-xs)] px-2 py-1.5 text-left font-medium text-[var(--cobalt-start)] hover:bg-[#F5F8FD] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tạo thư mục mới & thêm vào…</span>
              </button>
            ) : (
              <form onSubmit={(e) => void handleCreateBulkFolder(e)} className="flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  maxLength={100}
                  value={creatingName}
                  onChange={(e) => setCreatingName(e.target.value)}
                  placeholder="Tên thư mục…"
                  className="h-8 min-w-0 flex-1 rounded-[var(--radius-xs)] border border-[var(--cobalt-start)] px-2 text-[12px] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving || !creatingName.trim()}
                  className="h-8 rounded-[var(--radius-xs)] bg-[var(--cobalt-start)] px-2.5 text-[11.5px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  Thêm
                </button>
              </form>
            )}
          </div>
        </div>
      </FloatingPopover>
    </div>
  );
}
