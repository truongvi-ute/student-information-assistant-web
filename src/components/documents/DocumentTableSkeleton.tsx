import { DOC_TABLE_BODY, DOC_TABLE_CELL, DOC_TABLE_HEAD, DOC_TABLE_HEAD_CELL } from "@/components/documents/documentTableStyles";

interface DocumentTableSkeletonProps {
  role: "ADMIN" | "ADVISOR";
  rows?: number;
  label?: string;
}

/**
 * Skeleton giữ đúng khung cột bảng Desktop và danh sách Mobile khi tải dữ liệu,
 * tuân thủ prefers-reduced-motion.
 */
export function DocumentTableSkeleton({
  role,
  rows = 6,
  label = "Đang tải danh sách tài liệu…",
}: DocumentTableSkeletonProps) {
  const thirdColumnLabel = role === "ADMIN" ? "Người tải" : "Xét duyệt";
  const thirdColumnWidth = role === "ADMIN" ? "w-[152px]" : "w-[176px]";
  const fourthColumnWidth = role === "ADMIN" ? "w-[104px]" : "w-[100px]";
  const fifthColumnWidth = role === "ADMIN" ? "w-[144px]" : "w-[164px]";

  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}</span>

      {/* Mobile card skeleton */}
      <div className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0] bg-white @4xl:hidden">
        {Array.from({ length: Math.min(rows, 5) }).map((_, idx) => (
          <div key={idx} className="px-4 py-3.5 space-y-2.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-5 w-5 shrink-0 rounded-[4px] bg-[#E2E8F0]/80 motion-safe:animate-pulse" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-4/5 rounded bg-[#E2E8F0]/85 motion-safe:animate-pulse" />
                <div className="h-3 w-3/5 rounded bg-[#F1F5F9] motion-safe:animate-pulse" />
              </div>
            </div>
            <div className="flex items-center gap-2 pl-8">
              <div className="h-5 w-24 rounded-full bg-[#F1F5F9] motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop column-aligned skeleton */}
      <div className="hidden @4xl:block">
        <table className="w-full table-fixed border-b border-[#E2E8F0] text-left text-[13.5px]">
          <thead className={DOC_TABLE_HEAD}>
            <tr>
              <th className={`${DOC_TABLE_HEAD_CELL} pl-6`}>Tài liệu</th>
              <th className={`w-[144px] ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                Trạng thái
              </th>
              <th className={`${thirdColumnWidth} ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                {thirdColumnLabel}
              </th>
              <th className={`${fourthColumnWidth} ${DOC_TABLE_HEAD_CELL} whitespace-nowrap`}>
                Ngày tạo
              </th>
              <th className={`${fifthColumnWidth} ${DOC_TABLE_HEAD_CELL} pr-6 text-right whitespace-nowrap`}>
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody className={DOC_TABLE_BODY}>
            {Array.from({ length: rows }).map((_, idx) => (
              <tr key={idx}>
                <td className={`${DOC_TABLE_CELL} h-[64px] pl-6 align-middle`}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 h-5 w-5 shrink-0 rounded-[4px] bg-[#E2E8F0]/80 motion-safe:animate-pulse" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div
                        className="h-4 rounded bg-[#E2E8F0]/85 motion-safe:animate-pulse"
                        style={{ width: `${66 + ((idx * 11) % 24)}%` }}
                      />
                      <div
                        className="h-3 rounded bg-[#F1F5F9] motion-safe:animate-pulse"
                        style={{ width: `${38 + ((idx * 13) % 22)}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className={`${DOC_TABLE_CELL} align-middle`}>
                  <div className="h-4 w-24 rounded bg-[#E2E8F0]/75 motion-safe:animate-pulse" />
                </td>
                <td className={`${DOC_TABLE_CELL} align-middle`}>
                  <div className="h-4 w-28 rounded bg-[#F1F5F9] motion-safe:animate-pulse" />
                </td>
                <td className={`${DOC_TABLE_CELL} align-middle`}>
                  <div className="h-3.5 w-20 rounded bg-[#F1F5F9] motion-safe:animate-pulse" />
                </td>
                <td className={`${DOC_TABLE_CELL} pr-6 align-middle text-right`}>
                  <div className="ml-auto h-6 w-6 rounded bg-[#F1F5F9] motion-safe:animate-pulse" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
