import { useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Edit2,
  Folder,
  FolderOpen,
  FolderPlus,
  Layers,
  Loader2,
  MoreHorizontal,
  Plus,
  Trash2,
  Upload,
  X,
} from "@/components/icons/hugeicons";
import { useDocumentWorkspace } from "@/contexts/DocumentWorkspaceContext";
import { DOC_BTN_COMPACT_PRIMARY } from "@/components/documents/documentTableStyles";
import {
  MAX_FOLDER_DEPTH,
  countDescendants,
  getFolderPath,
  type DocumentFolder,
  type DocumentFolderNode,
} from "@/components/documents/documentOrganization";
import { FloatingPopover } from "@/components/documents/FloatingPopover";
import { FolderDeleteConfirmModal } from "@/components/documents/FolderDeleteConfirmModal";
import { cn } from "@/lib/utils";
import { generateClientMessageId } from "@/utils/client-message-id";

const NAV_ITEM_BASE =
  "group relative flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-[13px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]";
const NAV_ITEM_ACTIVE =
  "bg-[#F1F5F9] font-semibold text-[#0F172A] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-[#0E4DA4]";
const NAV_ITEM_IDLE =
  "font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]";
const FOLDER_ITEM_ACTIVE = "bg-[#F1F5F9] font-semibold text-[#0F172A]";

function FolderRowMenu({
  folder,
  canCreateChild,
  onStartRename,
  onStartCreateSubfolder,
  onRequestDelete,
}: {
  folder: DocumentFolder;
  canCreateChild: boolean;
  onStartRename: () => void;
  onStartCreateSubfolder: () => void;
  onRequestDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Tùy chọn thư mục ${folder.name}`}
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[#64748B] transition-opacity hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer ${
          open
            ? "opacity-100 bg-[#E2E8F0]/70 text-[#0F172A]"
            : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        }`}
      >
        <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <FloatingPopover
        open={open}
        anchorRef={triggerRef}
        onClose={() => setOpen(false)}
        align="right"
        widthClass="w-56"
        ariaLabel={`Thao tác thư mục ${folder.name}`}
      >
        <div className="p-1 text-[13px]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onStartRename();
            }}
            className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
            <span>Đổi tên</span>
          </button>
          <button
            type="button"
            disabled={!canCreateChild}
            title={
              canCreateChild
                ? undefined
                : `Thư mục đã đạt tối đa ${MAX_FOLDER_DEPTH} cấp`
            }
            onClick={() => {
              if (!canCreateChild) return;
              setOpen(false);
              onStartCreateSubfolder();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <FolderPlus className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <span>Tạo thư mục con</span>
            </span>
            {!canCreateChild && (
              <span className="text-[11px] font-medium text-[#64748B]">
                Tối đa 5 cấp
              </span>
            )}
          </button>
          <div className="my-1 border-t border-[#E2E8F0]" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onRequestDelete();
            }}
            className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-2 text-left text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xóa thư mục</span>
          </button>
        </div>
      </FloatingPopover>
    </>
  );
}

export function DocumentExplorerSidebar({
  isCollapsed,
  onSelectScope,
  onExpandSidebar,
}: {
  isCollapsed: boolean;
  onSelectScope: () => void;
  onExpandSidebar: () => void;
}) {
  const {
    role,
    activeSection,
    folderRoots,
    folderById,
    folderNodeById,
    activeFolder,
    smartView,
    folderId,
    loading,
    saving,
    counts,
    advisorRequestsStatus,
    selectAllDocuments,
    selectSmartView,
    selectFolderScope,
    changeFolder,
  } = useDocumentWorkspace();

  const [foldersOpen, setFoldersOpen] = useState(true);
  const [requestsSectionExpanded, setRequestsSectionExpanded] = useState(false);
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(() => new Set());

  const [createTargetParentId, setCreateTargetParentId] = useState<string | null | undefined>(
    undefined
  );
  const [createName, setCreateName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DocumentFolder | null>(null);

  if (isCollapsed) {
    return (
      <div className="mt-1 flex flex-col items-center border-t border-[#E2E8F0] px-2 pt-2.5">
        <button
          type="button"
          onClick={onExpandSidebar}
          title="Mở thư viện & thư mục"
          aria-label="Mở thư viện & thư mục"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
        >
          <Folder className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const isAllActive = smartView === "ALL" && !folderId;
  const isRequestsSection = activeSection === "REQUESTS";
  const showExplorerSections = !isRequestsSection || requestsSectionExpanded;

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = createName.trim();
    if (!trimmed || saving || createTargetParentId === undefined) return;
    const newId = generateClientMessageId();
    const ok = await changeFolder({
      action: "CREATE",
      folderId: newId,
      parentId: createTargetParentId,
      name: trimmed,
    });
    if (ok) {
      if (createTargetParentId) {
        setCollapsedNodes((prev) => {
          const next = new Set(prev);
          next.delete(createTargetParentId);
          return next;
        });
      }
      setCreateTargetParentId(undefined);
      setCreateName("");
      selectFolderScope(newId);
      onSelectScope();
    }
  }

  async function handleRenameSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || !renamingFolderId || saving) return;
    const ok = await changeFolder({
      action: "RENAME",
      folderId: renamingFolderId,
      name: trimmed,
    });
    if (ok) {
      setRenamingFolderId(null);
      setRenameValue("");
    }
  }

  function toggleNodeCollapse(nodeId: string) {
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }

  function renderCreateInput(placeholder: string, ariaLabel: string) {
    return (
      <form
        onSubmit={(e) => void handleCreateSubmit(e)}
        className="flex items-center gap-1 py-1"
      >
        <input
          type="text"
          autoFocus
          maxLength={100}
          placeholder={placeholder}
          aria-label={ariaLabel}
          value={createName}
          onChange={(e) => setCreateName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setCreateTargetParentId(undefined);
            }
          }}
          className="h-7 min-w-0 flex-1 rounded-[4px] border border-[#0E4DA4] bg-white px-2 text-[12px] text-[#0F172A] focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !createName.trim()}
          className={cn(DOC_BTN_COMPACT_PRIMARY, "h-7 px-2")}
        >
          Tạo
        </button>
        <button
          type="button"
          aria-label="Hủy tạo thư mục"
          onClick={() => setCreateTargetParentId(undefined)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#64748B] hover:bg-[#E2E8F0]/70 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </form>
    );
  }

  function renderFolderBranch(node: DocumentFolderNode) {
    const isActive = activeFolder?.id === node.id;
    const count = counts.byFolder.get(node.id) ?? 0;
    const hasChildren = node.children.length > 0;
    const isExpanded = !collapsedNodes.has(node.id);
    const canCreateChild = node.depth < MAX_FOLDER_DEPTH;
    const showChildCreate = createTargetParentId === node.id;
    const fullPathTitle = getFolderPath(node.id, folderById)
      .map((item) => item.name)
      .join(" / ");

    return (
      <li key={node.id}>
        {renamingFolderId === node.id ? (
          <form
            onSubmit={(e) => void handleRenameSubmit(e)}
            className="flex items-center gap-1 py-1"
          >
            <input
              type="text"
              autoFocus
              maxLength={100}
              aria-label="Tên thư mục mới"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setRenamingFolderId(null);
                }
              }}
              className="h-7 min-w-0 flex-1 rounded-[4px] border border-[#0E4DA4] bg-white px-2 text-[12px] text-[#0F172A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || !renameValue.trim()}
              className={cn(DOC_BTN_COMPACT_PRIMARY, "h-7 px-2")}
            >
              Lưu
            </button>
            <button
              type="button"
              onClick={() => setRenamingFolderId(null)}
              aria-label="Hủy đổi tên"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#64748B] hover:bg-[#E2E8F0]/70 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <div
            className={`group flex items-center gap-0.5 rounded-[6px] pr-1 transition-colors duration-150 ${
              isActive ? FOLDER_ITEM_ACTIVE : "hover:bg-[#F8FAFC]"
            }`}
          >
            {hasChildren ? (
              <button
                type="button"
                aria-label={isExpanded ? `Thu gọn ${node.name}` : `Mở rộng ${node.name}`}
                aria-expanded={isExpanded}
                onClick={() => toggleNodeCollapse(node.id)}
                className="ml-0.5 inline-flex h-5 w-4 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] cursor-pointer"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            ) : (
              <span className="ml-0.5 w-4 shrink-0" aria-hidden="true" />
            )}

            <button
              type="button"
              aria-current={isActive ? "true" : undefined}
              title={fullPathTitle || node.name}
              onClick={() => {
                selectFolderScope(node.id);
                onSelectScope();
              }}
              className={`flex min-w-0 flex-1 items-center gap-1.5 py-1.5 pl-0.5 text-left text-[13px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-[4px] ${
                isActive
                  ? "font-semibold text-[#0F172A]"
                  : "font-medium text-[#475569] group-hover:text-[#0F172A]"
              }`}
            >
              {isActive || (hasChildren && isExpanded) ? (
                <FolderOpen
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? "text-[#0E4DA4]" : "text-[#64748B]"
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Folder
                  className="h-3.5 w-3.5 shrink-0 text-[#64748B]"
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
              <span
                className={`shrink-0 text-[11.5px] tabular-nums ${
                  isActive
                    ? "font-semibold text-[#0E4DA4]"
                    : count === 0
                      ? "text-[#94A3B8]"
                      : "text-[#64748B]"
                }`}
              >
                {count}
              </span>
            </button>

            <FolderRowMenu
              folder={node}
              canCreateChild={canCreateChild}
              onStartRename={() => {
                setRenamingFolderId(node.id);
                setRenameValue(node.name);
                setCreateTargetParentId(undefined);
              }}
              onStartCreateSubfolder={() => {
                setFoldersOpen(true);
                setCollapsedNodes((prev) => {
                  const next = new Set(prev);
                  next.delete(node.id);
                  return next;
                });
                setCreateTargetParentId(node.id);
                setCreateName("");
                setRenamingFolderId(null);
              }}
              onRequestDelete={() => setDeleteTarget(node)}
            />
          </div>
        )}

        {((hasChildren && isExpanded) || showChildCreate) && (
          <ul className="ml-2 mt-0.5 space-y-0.5 border-l border-[#E2E8F0] pl-1.5">
            {showChildCreate && (
              <li>
                {renderCreateInput(`Thư mục con của ${node.name}…`, "Tên thư mục con")}
              </li>
            )}
            {node.children.map((child) => renderFolderBranch(child))}
          </ul>
        )}
      </li>
    );
  }

  const resolvedDeleteTarget = deleteTarget
    ? folderById.get(deleteTarget.id) ?? deleteTarget
    : null;
  const deleteDescendantCount = resolvedDeleteTarget
    ? countDescendants(folderNodeById.get(resolvedDeleteTarget.id))
    : 0;

  return (
    <>
      <nav
        aria-label="Cây tổ chức tài liệu"
        className="flex flex-col gap-3 border-t border-[#E2E8F0] px-2.5 pt-3 pb-4"
      >
        {isRequestsSection && (
          <button
            type="button"
            aria-expanded={requestsSectionExpanded}
            onClick={() => setRequestsSectionExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12px] font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <span className="min-w-0 truncate">
              Thư viện & Thư mục
              {!requestsSectionExpanded && (
                <span className="block text-[11px] font-normal text-[#94A3B8]">
                  Không lọc danh sách yêu cầu
                </span>
              )}
            </span>
            {requestsSectionExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        )}

        {showExplorerSections && (
          <>
            {/* Nhóm 1: Thư viện */}
            <div className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[11.5px] font-semibold text-[#64748B]">
                Thư viện
              </p>
              <button
                type="button"
                aria-current={isAllActive ? "true" : undefined}
                onClick={() => {
                  selectAllDocuments();
                  onSelectScope();
                }}
                className={`${NAV_ITEM_BASE} ${isAllActive ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE}`}
              >
                <Layers
                  className={`h-4 w-4 shrink-0 ${
                    isAllActive ? "text-[#0E4DA4]" : "text-[#64748B]"
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">Tất cả tài liệu</span>
                <span
                  className={`text-[12px] tabular-nums ${
                    isAllActive ? "font-semibold text-[#0E4DA4]" : "text-[#64748B]"
                  }`}
                >
                  {counts.all}
                </span>
              </button>

              {role === "ADVISOR" && (
                <>
                  <button
                    type="button"
                    aria-current={smartView === "MY_UPLOADS" ? "true" : undefined}
                    onClick={() => {
                      selectSmartView("MY_UPLOADS");
                      onSelectScope();
                    }}
                    className={`${NAV_ITEM_BASE} ${
                      smartView === "MY_UPLOADS" ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
                    }`}
                  >
                    <Upload
                      className={`h-4 w-4 shrink-0 ${
                        smartView === "MY_UPLOADS" ? "text-[#0E4DA4]" : "text-[#64748B]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">Tôi tải lên</span>
                    <span
                      className={`text-[12px] tabular-nums ${
                        smartView === "MY_UPLOADS"
                          ? "font-semibold text-[#0E4DA4]"
                          : "text-[#64748B]"
                      }`}
                    >
                      {counts.myUploads}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-current={smartView === "NEEDS_ATTENTION" ? "true" : undefined}
                    onClick={() => {
                      selectSmartView("NEEDS_ATTENTION");
                      onSelectScope();
                    }}
                    className={`${NAV_ITEM_BASE} ${
                      smartView === "NEEDS_ATTENTION" ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
                    }`}
                  >
                    <AlertCircle
                      className={`h-4 w-4 shrink-0 ${
                        counts.needsAttention !== null && counts.needsAttention > 0
                          ? "text-[#B45309]"
                          : smartView === "NEEDS_ATTENTION"
                            ? "text-[#0E4DA4]"
                            : "text-[#64748B]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">Cần xử lý</span>
                    <span
                      title={
                        advisorRequestsStatus === "error"
                          ? "Không thể tải trạng thái yêu cầu"
                          : undefined
                      }
                      className={`text-[12px] tabular-nums ${
                        counts.needsAttention !== null && counts.needsAttention > 0
                          ? "rounded-[4px] bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#92400E]"
                          : advisorRequestsStatus === "error"
                            ? "font-medium text-[#B91C1C]"
                            : "text-[#64748B]"
                      }`}
                    >
                      {counts.needsAttention === null
                        ? advisorRequestsStatus === "loading"
                          ? "…"
                          : "—"
                        : counts.needsAttention}
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                aria-current={smartView === "UNFILED" ? "true" : undefined}
                onClick={() => {
                  selectSmartView("UNFILED");
                  onSelectScope();
                }}
                className={`${NAV_ITEM_BASE} ${
                  smartView === "UNFILED" ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
                }`}
              >
                <Folder
                  className={`h-4 w-4 shrink-0 ${
                    smartView === "UNFILED" ? "text-[#0E4DA4]" : "text-[#64748B]"
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">Chưa xếp thư mục</span>
                <span
                  className={`text-[12px] tabular-nums ${
                    smartView === "UNFILED"
                      ? "font-semibold text-[#0E4DA4]"
                      : "text-[#64748B]"
                  }`}
                >
                  {counts.unfiled}
                </span>
              </button>

              {role === "ADMIN" && (
                <button
                  type="button"
                  aria-current={smartView === "RAG_FAILED" ? "true" : undefined}
                  onClick={() => {
                    selectSmartView("RAG_FAILED");
                    onSelectScope();
                  }}
                  className={`${NAV_ITEM_BASE} ${
                    smartView === "RAG_FAILED" ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
                  }`}
                >
                  <AlertCircle
                    className={`h-4 w-4 shrink-0 ${
                      counts.ragFailed > 0
                        ? "text-[#DC2626]"
                        : smartView === "RAG_FAILED"
                          ? "text-[#0E4DA4]"
                          : "text-[#64748B]"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">Lỗi xử lý</span>
                  <span
                    className={`text-[12px] tabular-nums ${
                      counts.ragFailed > 0
                        ? "rounded-[4px] bg-[#FEF2F2] px-1.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]"
                        : "text-[#64748B]"
                    }`}
                  >
                    {counts.ragFailed}
                  </span>
                </button>
              )}
            </div>

            {/* Nhóm 2: Thư mục chung (tối đa 5 cấp) */}
            <div className="border-t border-[#E2E8F0] pt-2.5">
              <div className="flex items-center justify-between gap-1 px-2">
                <button
                  type="button"
                  aria-expanded={foldersOpen}
                  onClick={() => setFoldersOpen((prev) => !prev)}
                  className="flex min-w-0 flex-1 items-center gap-1 rounded-[4px] py-1 text-left text-[11.5px] font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  {foldersOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">Thư mục chung</span>
                </button>
                <button
                  type="button"
                  disabled={loading || saving}
                  aria-label="Tạo thư mục mới"
                  title="Tạo thư mục mới"
                  onClick={() => {
                    setFoldersOpen(true);
                    setCreateTargetParentId(null);
                    setCreateName("");
                    setRenamingFolderId(null);
                  }}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[#475569] hover:bg-[#E2E8F0]/70 hover:text-[#0E4DA4] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {foldersOpen && (
                <div className="mt-1 space-y-0.5">
                  {createTargetParentId === null && (
                    <div className="px-1">
                      {renderCreateInput("Tên thư mục mới…", "Tên thư mục mới")}
                    </div>
                  )}

                  {loading ? (
                    <div className="flex items-center gap-2 px-2.5 py-2 text-[12px] text-[#64748B]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Đang tải thư mục…</span>
                    </div>
                  ) : folderRoots.length === 0 && createTargetParentId === undefined ? (
                    <p className="px-2.5 py-1.5 text-[12px] leading-relaxed text-[#64748B]">
                      Chưa có thư mục. Nhấn <strong className="font-semibold">+</strong> để tạo cây (tối đa {MAX_FOLDER_DEPTH} cấp).
                    </p>
                  ) : (
                    <ul className="space-y-0.5">
                      {folderRoots.map((root) => renderFolderBranch(root))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </nav>

      <FolderDeleteConfirmModal
        folder={resolvedDeleteTarget}
        descendantCount={deleteDescendantCount}
        saving={saving}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!resolvedDeleteTarget) return;
          const ok = await changeFolder({
            action: "DELETE",
            folderId: resolvedDeleteTarget.id,
          });
          if (ok) setDeleteTarget(null);
        }}
      />
    </>
  );
}
