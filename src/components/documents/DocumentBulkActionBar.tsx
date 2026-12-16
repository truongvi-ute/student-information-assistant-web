import { useMemo, useRef, useState } from "react";
import { ChevronDown, Folder, FolderMinus, FolderPlus, Plus, X } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { CreateAndAssignFolderForm } from "@/components/documents/DocumentFolderActions";
import { flattenFolderTree } from "@/components/documents/documentOrganization";
import { DocumentBottomSheet } from "@/components/documents/DocumentBottomSheet";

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
    exitSelectionMode,
  } = useDocumentWorkspace();

  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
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

  return (
    <div className="sticky bottom-0 z-30 mt-4 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 pointer-events-none">
      <div
        role="region"
        aria-label="Thanh thao tác hàng loạt"
        className="pointer-events-auto flex w-full sm:w-auto max-w-full flex-wrap items-center gap-2 rounded-[8px] border border-[#1E293B] bg-[#0F172A] px-3 py-2 text-[13px] text-white [box-shadow:var(--shadow-floating)]"
      >
        <button
          type="button"
          onClick={exitSelectionMode}
          aria-label="Hủy chọn"
          title="Hủy chọn (Esc)"
          className="inline-flex size-10 sm:size-8 shrink-0 items-center justify-center rounded-[6px] text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="font-semibold tabular-nums whitespace-nowrap pr-1">
          Đã chọn {selectedIds.length}<span className="max-sm:sr-only"> tài liệu</span>
        </span>

        <span className="hidden h-4 w-px shrink-0 bg-white/20 sm:inline-block" aria-hidden="true" />

        <button
          ref={folderBtnRef}
          type="button"
          disabled={saving}
          aria-expanded={folderMenuOpen}
          onClick={() => {
            setShowCreateForm(false);
            setFolderMenuOpen((prev) => !prev);
          }}
          className="inline-flex ml-auto min-h-10 items-center gap-1.5 rounded-[6px] bg-white/12 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:opacity-50 sm:min-h-0 sm:h-8 cursor-pointer"
        >
          <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Xếp <span className="hidden sm:inline">vào </span>thư mục</span>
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
            className="inline-flex w-full justify-center sm:w-auto min-h-10 items-center gap-1.5 rounded-[6px] bg-white/12 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/20 disabled:opacity-50 sm:min-h-0 sm:h-8 cursor-pointer"
          >
            <FolderMinus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sm:hidden">Gỡ khỏi thư mục này</span>
            <span className="hidden sm:inline-block max-w-[180px] truncate">Gỡ khỏi “{activeFolder.name}”</span>
          </button>
        )}
      </div>

      {/* Popover / Bottom sheet: Xếp vào thư mục */}
      <DocumentBottomSheet
        open={folderMenuOpen}
        anchorRef={folderBtnRef}
        onClose={() => setFolderMenuOpen(false)}
        title={`Xếp ${selectedIds.length} tài liệu vào thư mục`}
        align="left"
        widthClass="w-72"
        ariaLabel="Chọn thư mục đích"
      >
        <div className="p-1.5 text-[13px]">
          <p className="hidden px-1.5 pb-1 text-[12px] font-semibold text-[#64748B] sm:block">
            Thêm {selectedIds.length} tài liệu vào
          </p>
          {flatFolders.length === 0 ? (
            <p className="px-2 py-2.5 text-[12.5px] text-[#64748B]">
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
                    className="flex min-h-9 w-full items-center gap-2 rounded-[5px] py-1.5 pr-2 text-left text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-1.5 border-t border-[#E2E8F0] pt-1.5">
            {!showCreateForm ? (
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="flex min-h-9 w-full items-center gap-1.5 rounded-[5px] px-2 py-1.5 text-left font-medium text-[var(--ink-950)] hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tạo thư mục mới & thêm vào…</span>
              </button>
            ) : (
              <CreateAndAssignFolderForm
                key={selectedIds.join(",")}
                documentIds={selectedIds}
                onDone={() => setFolderMenuOpen(false)}
              />
            )}
          </div>
        </div>
      </DocumentBottomSheet>
    </div>
  );
}
