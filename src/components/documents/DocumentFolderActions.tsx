import { useMemo, useRef, useState, type FormEvent } from "react";
import { Folder, Plus } from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { DOC_BTN_COMPACT_PRIMARY } from "@/components/documents/documentTableStyles";
import { flattenFolderTree, getFolderPath } from "@/components/documents/documentOrganization";
import { DocumentBottomSheet } from "@/components/documents/DocumentBottomSheet";
import { FloatingPopover } from "@/components/documents/FloatingPopover";
import { generateClientMessageId } from "@/utils/client-message-id";
import type { DocumentItem } from "@/types/document";

export function DocumentFolderBadges({
  docId,
  maxVisible = 1,
  inline = false,
}: {
  docId: string;
  maxVisible?: number;
  inline?: boolean;
}) {
  const { foldersByDocId, folderById, selectFolderScope } = useDocumentWorkspace();
  const [extraOpen, setExtraOpen] = useState(false);
  const extraBtnRef = useRef<HTMLButtonElement>(null);
  const docFolders = foldersByDocId.get(docId);
  if (!docFolders || docFolders.length === 0) return null;

  const visible = docFolders.slice(0, maxVisible);
  const extraFolders = docFolders.slice(maxVisible);
  const extraCount = extraFolders.length;

  return (
    <div
      className={
        inline
          ? "inline-flex min-w-0 max-w-full items-center gap-1"
          : "mt-1 flex flex-wrap items-center gap-1.5"
      }
    >
      {visible.map((folder) => {
        const pathLabel = getFolderPath(folder.id, folderById)
          .map((item) => item.name)
          .join(" / ");
        return (
          <button
            key={folder.id}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              selectFolderScope(folder.id);
            }}
            title={`Mở thư mục: ${pathLabel || folder.name}`}
            className="inline-flex min-w-0 max-w-[144px] items-center gap-1 rounded-[4px] py-0.5 text-[12px] font-normal text-[#64748B] transition-colors hover:text-[#0E4DA4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            <Folder className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
            <span className="truncate">{folder.name}</span>
          </button>
        );
      })}
      {extraCount > 0 && (
        <>
          <button
            ref={extraBtnRef}
            type="button"
            aria-expanded={extraOpen}
            aria-haspopup="dialog"
            aria-label={`Xem thêm ${extraCount} thư mục`}
            title={extraFolders.map((f) => f.name).join(", ")}
            onClick={(event) => {
              event.stopPropagation();
              setExtraOpen((prev) => !prev);
            }}
            className="inline-flex shrink-0 items-center rounded-[4px] px-1 py-0.5 text-[11.5px] font-medium text-[#64748B] tabular-nums transition-colors hover:bg-[#F1F5F9] hover:text-[#0E4DA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
          >
            +{extraCount}
          </button>
          <FloatingPopover
            open={extraOpen}
            anchorRef={extraBtnRef}
            onClose={() => setExtraOpen(false)}
            align="left"
            widthClass="w-64"
            ariaLabel="Danh sách thư mục của tài liệu"
          >
            <div className="p-1.5 text-[12.5px]">
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                Thư mục ({docFolders.length})
              </p>
              <ul className="max-h-52 space-y-0.5 overflow-y-auto">
                {docFolders.map((folder) => {
                  const fullPath = getFolderPath(folder.id, folderById)
                    .map((item) => item.name)
                    .join(" / ");
                  return (
                    <li key={folder.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setExtraOpen(false);
                          selectFolderScope(folder.id);
                        }}
                        title={fullPath || folder.name}
                        className="flex w-full items-center gap-2 rounded-[5px] px-2 py-1.5 text-left text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#0E4DA4] cursor-pointer"
                      >
                        <Folder className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">
                          {fullPath || folder.name}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </FloatingPopover>
        </>
      )}
    </div>
  );
}

export function FolderAssignSheet({
  doc,
  open,
  anchorRef,
  anchorEl,
  onClose,
}: {
  doc: DocumentItem;
  open: boolean;
  anchorRef?: React.RefObject<HTMLElement | null>;
  anchorEl?: HTMLElement | null;
  onClose: () => void;
}) {
  const { folderRoots, saving, changeFolder } = useDocumentWorkspace();
  const [filterText, setFilterText] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  const flatFolders = useMemo(() => flattenFolderTree(folderRoots), [folderRoots]);
  const filteredFolders = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return flatFolders;
    return flatFolders.filter(({ pathText }) => pathText.toLowerCase().includes(q));
  }, [flatFolders, filterText]);

  return (
    <DocumentBottomSheet
      open={open}
      anchorRef={anchorRef}
      anchorEl={anchorEl}
      onClose={() => {
        setFilterText("");
        setShowCreateForm(false);
        onClose();
      }}
      title="Xếp vào thư mục chung"
      align="right"
      widthClass="w-72"
      ariaLabel={`Chọn thư mục cho ${doc.title}`}
    >
      <div className="p-1.5 text-[13px]">
        <p className="hidden px-1.5 pb-1.5 text-[12px] font-semibold text-[#64748B] sm:block">
          Xếp vào thư mục chung
        </p>

        {flatFolders.length > 6 && (
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Tìm thư mục…"
            className="mb-1.5 h-8 w-full rounded-[5px] border border-[#E2E8F0] px-2.5 text-[12.5px] text-[#0F172A] focus:border-[#0E4DA4] focus:outline-none"
          />
        )}

        {filteredFolders.length === 0 ? (
          <p className="px-2 py-2.5 text-[12.5px] text-[#64748B]">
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
                    className="flex min-h-9 cursor-pointer items-center gap-2 rounded-[5px] py-1.5 pr-2 hover:bg-[#F1F5F9]"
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
                      className="size-4 shrink-0 accent-[#0E4DA4] sm:size-3.5"
                    />
                    <Folder
                      className="h-3.5 w-3.5 shrink-0 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-[#0F172A]">{folder.name}</span>
                  </label>
                </li>
              );
            })}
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
              <span>Tạo thư mục mới…</span>
            </button>
          ) : (
            <CreateAndAssignFolderForm
              key={doc.documentId}
              documentIds={[doc.documentId]}
              onDone={() => setShowCreateForm(false)}
            />
          )}
        </div>
      </div>
    </DocumentBottomSheet>
  );
}

export function CreateAndAssignFolderForm({
  documentIds,
  onDone,
}: {
  documentIds: string[];
  onDone: () => void;
}) {
  const { changeFolder, saving, error, folderById } = useDocumentWorkspace();
  const [name, setName] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !name.trim()) return;

    const folderId = createdId ?? generateClientMessageId();
    if (!createdId) {
      const created = await changeFolder({ action: "CREATE", folderId, parentId: null, name: name.trim() });
      if (!created) return;
      setCreatedId(folderId);
    }

    const added = await changeFolder({ action: "ADD", folderId, documentIds });
    if (added) onDone();
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <p role="alert" className="mb-2 text-xs text-[#B91C1C]">
          {createdId && folderById.has(createdId)
            ? "Đã tạo thư mục nhưng chưa xếp được tài liệu. Hãy thử lại."
            : error}
        </p>
      )}
      <div className="flex items-center gap-1">
        <input
          type="text"
          autoFocus
          maxLength={100}
          value={name}
          readOnly={saving || !!createdId}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tên thư mục…"
          className="h-8 min-w-0 flex-1 rounded-[5px] border border-[#0E4DA4] px-2 text-[12.5px] focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !name.trim() || (!!createdId && !folderById.has(createdId))}
          className={DOC_BTN_COMPACT_PRIMARY}
        >
          {createdId ? "Thử lại" : "Thêm"}
        </button>
      </div>
    </form>
  );
}
