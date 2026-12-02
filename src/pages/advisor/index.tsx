import Head from "next/head";
import Link from "next/link";
import { Users, MessageSquare, Calendar, ArrowRight, ShieldAlert, FileText, Upload } from "@/components/icons/hugeicons";
import { useAuth } from "@/contexts/AuthContext";
import { ROUTES } from "@/routes";

export default function AdvisorDashboardPage() {
  const { user } = useAuth();

  // Kiểm tra cảnh báo nếu vai trò hiện tại không phải ADVISOR
  if (user && user.role !== "ADVISOR") {
    return (
      <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-6 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-[#B91C1C]" />
        <h2 className="mt-3 text-lg font-semibold text-[#B91C1C]">Không có quyền truy cập</h2>
        <p className="mt-1 text-sm text-[#7F1D1D]">
          Khu vực này chỉ dành riêng cho Cố vấn học tập (ADVISOR).
        </p>
      </div>
    );
  }

  const statCards = [
    { title: "Sinh viên phụ trách", value: "--", desc: "Lớp học & Chuyên ngành", icon: Users, color: "text-[#1D4ED8] bg-[#EFF6FF]" },
    { title: "Tin nhắn tư vấn", value: "--", desc: "Đang chờ giải đáp", icon: MessageSquare, color: "text-[#15803D] bg-[#F0FDF4]" },
    { title: "Lịch hẹn sinh viên", value: "--", desc: "Trong tuần này", icon: Calendar, color: "text-[#D97706] bg-[#FFFBEB]" },
  ];

  return (
    <>
      <Head>
        <title>Cổng Cố vấn học tập | UTEChatBot HCMUTE</title>
      </Head>

      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#0B1A33] sm:text-2xl">
            Bàn làm việc Cố vấn
          </h2>
          <p className="mt-1 text-sm text-[#4E617D]">
            Chào mừng Thầy/Cô {user?.fullName || "Cố vấn"}. Theo dõi danh sách sinh viên và các yêu cầu tư vấn học tập.
          </p>
        </div>

        {/* Lưới thống kê */}
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex items-center gap-4 rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-[0_1px_3px_rgba(11,26,51,0.03)]"
              >
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#4E617D]">{card.title}</p>
                  <p className="font-display text-xl font-bold tabular-nums text-[#0B1A33]">{card.value}</p>
                  <p className="truncate text-xs text-[#5B6E8A]">{card.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Thao tác nhanh */}
        <div>
          <h3 className="font-display text-base font-semibold text-[#0B1A33] mb-3">Thao tác nhanh</h3>
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
            {/* Thẻ 1: Tư vấn */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-[0_1px_3px_rgba(11,26,51,0.03)]">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7EFFB] text-[#0E4DA4]">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <h4 className="font-display font-semibold text-[#0B1A33]">Hộp thư tư vấn sinh viên</h4>
                </div>
                <p className="text-xs text-[#4E617D] leading-relaxed">
                  Trao đổi, giải đáp trực tiếp các câu hỏi và thắc mắc đào tạo từ sinh viên phụ trách.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#DCE4F0]">
                <Link
                  href={ROUTES.PORTAL.CHAT}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0E4DA4] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#0A3C82]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Mở hộp thư tư vấn</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-0.5" />
                </Link>
              </div>
            </div>

            {/* Thẻ 2: Quản lý & Tải lên tài liệu */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-[0_1px_3px_rgba(11,26,51,0.03)]">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#0E7C5B]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <h4 className="font-display font-semibold text-[#0B1A33]">Quản lý & Tải lên tài liệu</h4>
                </div>
                <p className="text-xs text-[#4E617D] leading-relaxed">
                  Tải lên tài liệu hướng dẫn đào tạo (.pdf, .docx) và gửi yêu cầu phê duyệt nguồn tri thức RAG.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#DCE4F0]">
                <Link
                  href={ROUTES.ADVISOR.DOCUMENTS}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0E7C5B] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#0A6248]"
                >
                  <Upload className="h-4 w-4" />
                  <span>Đi đến Kho tài liệu & Tải lên</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

