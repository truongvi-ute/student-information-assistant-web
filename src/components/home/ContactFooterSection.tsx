import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Building,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  FileText,
  MessageSquare,
  Phone,
  Users,
} from "@/components/icons/hugeicons";
import { HcmuteEmblem, SiaLogo } from "@/components/brand/SiaLogo";

interface ContactFooterSectionProps {
  isDeckMode: boolean;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
  secondaryIcon?: "chat" | "users" | "documents";
  ctaSubtitle?: string;
  onNavigateSection?: (sectionId: string) => void;
}

const AAO_SCOPES = ["Đăng ký môn", "Bảng điểm", "Tốt nghiệp", "Ngoại ngữ"];

const AAO_PORTALS = [
  {
    host: "aao.hcmute.edu.vn",
    desc: "Quy chế, thông báo & biểu mẫu",
    href: "https://aao.hcmute.edu.vn",
  },
  {
    host: "online.hcmute.edu.vn",
    desc: "Đăng ký học phần, TKB & điểm",
    href: "https://online.hcmute.edu.vn",
  },
  {
    host: "hcmute.edu.vn",
    desc: "Trường ĐH Công nghệ Kỹ thuật TP.HCM",
    href: "https://hcmute.edu.vn",
  },
];

const QUICK_NAV_ITEMS = [
  { id: "kiem-chung", label: "Kiểm chứng" },
  { id: "quy-trinh", label: "Quy trình" },
];

const AAO_ADDRESS = "Số 01 Võ Văn Ngân, P. Thủ Đức, TP.HCM";
const AAO_MAP_URL =
  "https://maps.google.com/?q=01+V%C3%B5+V%C4%83n+Ng%C3%A2n,+Th%E1%BB%A7+%C4%90%E1%BB%A9c,+TP.HCM";

/**
 * Slide 4 (#lien-he): Khối liên hệ & chân trang chuyên biệt cho Phòng Đào tạo (HCMUTE).
 * Bố cục Bento 3 tầng nền tối, thông tin ngắn gọn, có sao chép 1 chạm và liên kết thật.
 */
export function ContactFooterSection({
  isDeckMode,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
  secondaryIcon = "chat",
  ctaSubtitle = "Hỏi AI để nhận câu trả lời kèm nguồn trích dẫn hoặc nhắn tin với tư vấn viên.",
  onNavigateSection,
}: ContactFooterSectionProps) {
  const SecondaryIcon =
    secondaryIcon === "users"
      ? Users
      : secondaryIcon === "documents"
        ? FileText
        : MessageSquare;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
      }, 1800);
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ Clipboard API
    }
  };

  const handleSectionClick = (
    event: MouseEvent<HTMLAnchorElement>,
    sectionId: string
  ) => {
    if (!onNavigateSection) return;
    event.preventDefault();
    onNavigateSection(sectionId);
  };

  return (
    <footer
      id="lien-he"
      className={`relative overflow-hidden bg-[#0B1A33] text-[#F8FBFF] ${
        isDeckMode
          ? "min-h-full flex flex-col justify-center pt-18 pb-6"
          : "scroll-mt-16 py-14 sm:py-16"
      }`}
    >
      {/* Vầng sáng cobalt tiết chế ở đỉnh để tạo chiều sâu nền tối */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 48% at 50% 0%, rgba(37, 99, 235, 0.24) 0%, rgba(14, 77, 164, 0.08) 45%, transparent 75%)",
        }}
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Tầng 1: Khối hành động kép nổi bật */}
        <div className="rounded-2xl border border-white/12 bg-white/[0.04] px-5 py-5 sm:px-7 sm:py-5.5 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-[13px] font-medium text-[#8CB4F0]">
              SIA · Trợ lý sinh viên HCMUTE
            </p>
            <h2 className="mt-1 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] leading-[1.2] text-white">
              Cần tra cứu quy chế hay tư vấn ngay?
            </h2>
            <p className="mt-1.5 text-[15px] leading-[1.55] text-[#C0CDE2]">
              {ctaSubtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row shrink-0 gap-2.5">
            <Link
              href={primaryHref}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-[14.5px] font-semibold text-[#0B1A33] hover:bg-[#EEF3FA] active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1A33]"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.06] px-4.5 text-[14.5px] font-medium text-white hover:bg-white/[0.12] hover:border-white/30 active:scale-[0.99] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1A33]"
            >
              <SecondaryIcon className="h-4 w-4 text-[#8CB4F0]" aria-hidden="true" />
              <span>{secondaryLabel}</span>
            </Link>
          </div>
        </div>

        {/* Tầng 2: Bento 3 thẻ chuyên biệt Phòng Đào tạo */}
        <div className="mt-5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
          <p className="text-[13px] font-semibold text-[#DCE6F5]">
            Thông tin liên hệ chính thức · Phòng Đào tạo HCMUTE
          </p>
          <p className="hidden sm:block text-[12.5px] text-[#9FB2CC]">
            Kênh tiếp nhận thủ tục và văn bản chính thức của trường
          </p>
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
          {/* Thẻ 1: Tiếp nhận trực tiếp */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors duration-150 hover:border-[#60A5FA]/40">
            <div>
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <Building className="h-4 w-4 text-[#8CB4F0]" aria-hidden="true" />
                <h3>Tiếp nhận trực tiếp</h3>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {AAO_SCOPES.map((scope) => (
                  <span
                    key={scope}
                    className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[12.5px] text-[#DCE6F5]"
                  >
                    {scope}
                  </span>
                ))}
              </div>

              <div className="mt-4 space-y-2 text-[13.5px] leading-[1.5] text-[#C0CDE2]">
                <p className="flex items-start gap-2">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#8CB4F0]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-white">Phòng A1-201</strong>
                    {" · "}Tầng 2, Tòa nhà Trung tâm
                  </span>
                </p>
                <p className="pl-6 text-[#C0CDE2]">{AAO_ADDRESS}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3">
              <a
                href={AAO_MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-lg border border-white/14 bg-white/[0.05] px-3 text-[12.5px] font-medium text-white hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Bản đồ</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => void handleCopy("address", AAO_ADDRESS)}
                aria-label="Sao chép địa chỉ Phòng Đào tạo"
                className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-lg border border-white/14 bg-white/[0.05] px-3 text-[12.5px] font-medium text-[#DCE6F5] hover:bg-white/[0.12] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {copiedKey === "address" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                    <span className="text-[#34D399]">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chép địa chỉ</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Thẻ 2: Liên hệ & Giờ làm việc */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors duration-150 hover:border-[#60A5FA]/40">
            <div>
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <Phone className="h-4 w-4 text-[#8CB4F0]" aria-hidden="true" />
                <h3>Liên hệ & Giờ làm việc</h3>
              </div>

              <div className="mt-3.5 space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <a
                    href="tel:02838961333"
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-2 font-medium text-white tabular-nums hover:text-[#8CB4F0] hover:underline underline-offset-4"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#8CB4F0]" aria-hidden="true" />
                    <span>(028) 3896 1333</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy("phone", "(028) 3896 1333")}
                    aria-label="Sao chép số điện thoại Phòng Đào tạo"
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-lg px-2.5 text-[12px] text-[#C0CDE2] hover:bg-white/[0.08] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {copiedKey === "phone" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                        <span className="text-[#34D399]">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chép</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pl-6 text-[#C0CDE2]">
                  <a
                    href="tel:02837221223"
                    className="inline-flex min-h-10 sm:min-h-7 items-center tabular-nums hover:text-white hover:underline underline-offset-4"
                  >
                    (028) 3722 1223
                  </a>
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[12px] text-[#DCE6F5] tabular-nums">
                    Nội bộ 8120
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <a
                    href="mailto:pdt@hcmute.edu.vn"
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-2 font-medium text-white hover:text-[#8CB4F0] hover:underline underline-offset-4"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#8CB4F0]" aria-hidden="true" />
                    <span>pdt@hcmute.edu.vn</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy("email", "pdt@hcmute.edu.vn")}
                    aria-label="Sao chép email Phòng Đào tạo"
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-lg px-2.5 text-[12px] text-[#C0CDE2] hover:bg-white/[0.08] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {copiedKey === "email" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                        <span className="text-[#34D399]">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chép</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-[12.5px] text-[#C0CDE2] tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#8CB4F0]" aria-hidden="true" />
              <span>Thứ 2 – Thứ 6 · 07:30–11:30 · 13:00–17:00</span>
            </div>
          </div>

          {/* Thẻ 3: Cổng Đào tạo chính thức */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors duration-150 hover:border-[#60A5FA]/40">
            <div>
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <ExternalLink className="h-4 w-4 text-[#8CB4F0]" aria-hidden="true" />
                <h3>Cổng Đào tạo chính thức</h3>
              </div>

              <ul className="mt-3 divide-y divide-white/8">
                {AAO_PORTALS.map((portal) => (
                  <li key={portal.host}>
                    <a
                      href={portal.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-11 sm:min-h-10 items-center justify-between gap-3 py-2 text-left transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-white group-hover:text-[#8CB4F0]">
                          {portal.host}
                        </p>
                        <p className="truncate text-[12.5px] text-[#C0CDE2]">
                          {portal.desc}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 text-[#8CB4F0] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                        aria-hidden="true"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Tầng 3: Thanh chân trang gọn 1 hàng */}
        <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-[#C0CDE2]">
            <div className="inline-flex items-center gap-2 shrink-0">
              <HcmuteEmblem tone="dark" size="xs" />
              <SiaLogo tone="dark" size="sm" className="pt-1" />
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-white/30">
              ·
            </span>
            <span>
              Đồ án TLCN tại HCMUTE · Thông tin tham khảo, không thay thế thông báo chính thức.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[13px]">
            {QUICK_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleSectionClick(e, item.id)}
                className="inline-flex min-h-10 sm:min-h-8 items-center rounded-lg px-2.5 text-[#C0CDE2] hover:bg-white/[0.08] hover:text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {item.label}
              </a>
            ))}
            <a
              href="#top"
              onClick={(e) => handleSectionClick(e, "top")}
              className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-lg border border-white/14 bg-white/[0.05] px-3 font-medium text-white hover:bg-white/[0.12] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đầu trang</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
