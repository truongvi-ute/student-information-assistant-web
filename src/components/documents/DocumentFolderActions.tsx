import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Folder, FolderPlus, Plus } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { flattenFolderTree } from "@/components/documents/documentOrganization";
import { FloatingPopover } from "@/components/documents/FloatingPopover";
import { DOC_BTN_ROW_NEUTRAL } from "@/components/documents/documentTableStyles";
import type { DocumentItem } from "@/types/document";

export function DocumentSelectAllCheckbox({ visibleIds }: { visibleIds: string[] }) {
  const { selected, toggleSelectAll } = useDocumentWorkspace();
  const checkboxRef = useRef<HTMLInputElement>(null);

  const selectedCount = useMemo(
    () => visibleIds.filter((id) => selected.has(id)).length,
    [visibleIds, selected]
  );
  const allSelected = visibleIds.length > 0 && selectedCount === visibleIds.length;
  const indeterminate = selectedCount > 0 && selectedCount < visibleIds.length;

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={checkboxRef}
      type="checkbox"
      disabled={visibleIds.length === 0}
      checked={allSelected}
      onChange={() => toggleSelectAll(visibleIds)}
      aria-label="Chọn tất cả tài liệu đang hiển thị"
      className="size-4 shrink-0 cursor-pointer accent-[var(--cobalt-start)] disabled:cursor-not-allowed"
    />
  );
}

export function DocumentSelection({ doc }: { doc: DocumentItem }) {
  const { selected, toggleSelection } = useDocumentWorkspace();
  return (
    <input
      type="checkbox"
      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--cobalt-start)]"
      aria-label={`Chọn ${doc.title}`}
      checked={selected.has(doc.documentId)}
      onChange={() => toggleSelection(doc.documentId)}
    />
  );
}

export function DocumentFolderBadges({
  docId,
  maxVisible = 2,
  inline = false,
}: {
  docId: string;
  maxVisible?: number;
  inline?: boolean;
}) {
  const { foldersByDocId, folderById, selectFolderScope } = useDocumentWorkspace();
  const docFolders = foldersByDocId.get(docId);
  if (!docFolders || docFolders.length === 0) return null;

  const visible = docFolders.slice(0, maxVisible);
  const extraCount = docFolders.length - visible.length;

  return (
    <div
      className={
        inline
          ? "inline-flex min-w-0 items-center gap-1"
          : "mt-1.5 flex flex-wrap items-center gap-1"
      }
    >
      {visible.map((folder) => {
        const parentName = folder.parentId ? folderById.get(folder.parentId)?.name : null;
        const tooltip = parentName ? `${parentName} / ${folder.name}` : folder.name;
        return (
          <button
            key={folder.id}
            type="button"
            onClick={() => selectFolderScope(folder.id)}
            title={`Mở thư mục: ${tooltip}`}
            className="inline-flex max-w-[148px] items-center gap-1 rounded-[var(--radius-xs)] border border-[#D4E1F4] bg-[#F5F8FD] px-1.5 py-0.5 text-[11px] font-medium text-[#293E5C] hover:border-[var(--cobalt-start)] hover:text-[var(--cobalt-start)] cursor-pointer"
          >
            <Folder className="h-3 w-3 shrink-0 text-[var(--cobalt-start)]" aria-hidden="true" />
            <span className="truncate">{folder.name}</span>
          </button>
        );
      })}
      {extraCount > 0 && (
        <span
          title={docFolders
            .slice(maxVisible)
            .map((f) => f.name)
            .join(", ")}
          className="inline-flex shrink-0 items-center rounded-[var(--radius-xs)] border border-[var(--border-card-flat)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-subtle)]"
        >
          +{extraCount}
        </span>
      )}
    </div>
  );
}

export function DocumentFolderAssignButton({
  doc,
  fullWidth = false,
  compactIcon = false,
}: {
  doc: DocumentItem;
  fullWidth?: boolean;
  compactIcon?: boolean;
}) {
  const {
    folderRoots,
    folders,
    saving,
    changeFolder,
    createFolderAndAssign,
  } = useDocumentWorkspace();
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [creatingName, setCreatingName] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const flatFolders = useMemo(() => flattenFolderTree(folderRoots), [folderRoots]);
  const filteredFolders = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return flatFolders;
    return flatFolders.filter(({ pathText }) => pathText.toLowerCase().includes(q));
  }, [flatFolders, filterText]);

  const docFolderCount = useMemo(
    () =>
      folders.reduce(
        (count, folder) =>
          folder.documentIds.includes(doc.documentId) ? count + 1 : count,
        0
      ),
    [folders, doc.documentId]
  );

  async function handleQuickCreate(event: FormEvent) {
    event.preventDefault();
    const trimmed = creatingName.trim();
    if (!trimmed || saving) return;
    const ok = await createFolderAndAssign(trimmed, null, [doc.documentId]);
    if (ok) {
      setCreatingName("");
      setShowCreateForm(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Xếp “${doc.title}” vào thư mục`}
        aria-expanded={open}
        title={
          compactIcon
            ? docFolderCount > 0
              ? `Xếp vào thư mục (đang thuộc ${docFolderCount} thư mục)`
              : "Xếp vào thư mục"
            : undefined
        }
        onClick={() => {
          setFilterText("");
          setShowCreateForm(false);
          setOpen((prev) => !prev);
        }}
        className={
          compactIcon
            ? `${DOC_BTN_ROW_NEUTRAL} relative h-8 w-8 shrink-0 px-0`
            : `${DOC_BTN_ROW_NEUTRAL} ${
                fullWidth ? "min-h-10 h-10 w-full text-[13px]" : ""
              }`
        }
      >
        <FolderPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {compactIcon ? (
          docFolderCount > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--cobalt-start)] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
              {docFolderCount}
            </span>
          )
        ) : (
          <span>{docFolderCount > 0 ? `Thư mục (${docFolderCount})` : "Thư mục"}</span>
        )}
      </button>

      <FloatingPopover
        open={open}
        anchorRef={triggerRef}
        onClose={() => setOpen(false)}
        align="right"
        widthClass="w-64"
        ariaLabel={`Chọn thư mục cho ${doc.title}`}
      >
        <div className="p-2 text-[12.5px]">
          <p className="px-1.5 pb-1.5 text-[11.5px] font-semibold text-[var(--ink-subtle)]">
            Xếp vào thư mục chung
          </p>

          {flatFolders.length > 6 && (
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Tìm thư mục…"
              className="mb-1.5 h-8 w-full rounded-[var(--radius-xs)] border border-[var(--border-input)] px-2 text-[12px] focus:border-[var(--cobalt-start)] focus:outline-none"
            />
          )}

          {filteredFolders.length === 0 ? (
            <p className="px-1.5 py-2 text-[12px] text-[var(--ink-subtle)]">
              {flatFolders.length === 0
                ? "Chưa có thư mục nào."
                : "Không tìm thấy thư mục phù hợp."}
            </p>
          ) : (
            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {filteredFolders.map(({ folder, depth, pathText }) => {
                const checked = folder.documentIds.includes(doc.documentId);
                return (
                  <li key={folder.id}>
                    <label
                      title={pathText}
                      style={{ paddingLeft: `${8 + (depth - 1) * 14}px` }}
                      className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-xs)] py-1.5 pr-2 hover:bg-[var(--surface-subtle)]"
                    >
                      <input
                        type="checkbox"
                        disabled={saving}
                        checked={checked}
                        onChange={() => {
                          void changeFolder({
                            action: checked ? "REMOVE" : "ADD",
                            folderId: folder.id,
                            documentIds: [doc.documentId],
                          });
                        }}
                        className="size-3.5 shrink-0 accent-[var(--cobalt-start)]"
                      />
                      <Folder
                        className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    </label>
                  </li>
                );
              })}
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
                <span>Tạo thư mục mới…</span>
              </button>
            ) : (
              <form onSubmit={(e) => void handleQuickCreate(e)} className="flex items-center gap-1">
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
    </>
  );
}
