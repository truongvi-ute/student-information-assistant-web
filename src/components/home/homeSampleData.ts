import { MAX_DOCUMENT_SIZE_MB } from "@/validations/document.validation";

export interface HomeCitationSample {
  id: string;
  tabLabel: string;
  question: string;
  answerSummary: string;
  answerBullets: string[];
  sourceTitle: string;
  originalFilename: string;
  chunkCount: number;
  pageNumber?: number;
  excerptBefore: string;
  excerptHighlight: string;
  excerptAfter: string;
}

export interface PublicRegulationItem {
  code: string;
  title: string;
  scope: string;
  keywords: string[];
  sampleQuestion: string;
}

export interface WorkflowStageItem {
  id: "ai-citation" | "advisor-realtime" | "rag-governance";
  title: string;
  summary: string;
  detailHeadline: string;
  detailDescription: string;
  stageNodes: Array<{
    code: string;
    label: string;
    tone: "slate" | "cobalt" | "emerald";
  }>;
  actionLabel: string;
  actionType: "chatbot" | "chat" | "portal";
}

export interface LifecycleDemoState {
  id: string;
  lifecycle: string;
  rag: string;
  label: string;
  ragLive: boolean;
  tone: "slate" | "cobalt" | "amber" | "emerald" | "muted";
  advisorRole: string;
  adminRole: string;
  aiEffect: string;
}

export interface HomeQuickSuggestion {
  label: string;
  query: string;
}

export const HOME_QUICK_SUGGESTIONS: HomeQuickSuggestion[] = [
  {
    label: "CNTT K2023 cần bao nhiêu tín chỉ?",
    query: "Ngành Công nghệ thông tin K2023 cần tích lũy bao nhiêu tín chỉ?",
  },
  {
    label: "Khi nào bị hạ bậc tốt nghiệp?",
    query: "Khi nào sinh viên bị hạ bậc xếp loại tốt nghiệp?",
  },
  {
    label: "Chuẩn đầu ra ngoại ngữ mới nhất?",
    query: "Quy định chuẩn đầu ra ngoại ngữ hiện hành áp dụng thế nào, có thay thế quy định cũ không?",
  },
];

export const HOME_HERO_VERIFIED_CITATION = {
  sampleId: "cntt-k2023",
  label: "Xem ví dụ trích dẫn từ văn bản gốc",
  ariaLabel:
    "Xem ví dụ minh họa đối chiếu trích dẫn từ văn bản quy chế gốc",
} as const;

export const HOME_CITATION_SAMPLES: HomeCitationSample[] = [
  {
    id: "cntt-k2023",
    tabLabel: "Tín chỉ tốt nghiệp",
    question: "Ngành CNTT khóa 2023 cần bao nhiêu tín chỉ để tốt nghiệp?",
    answerSummary:
      "Theo CTĐT chính thức ngành CNTT K2023, sinh viên cần tích lũy tối thiểu 150 tín chỉ (không tính GDTC và GDQP-AN).",
    answerBullets: [
      "Giáo dục đại cương: 49 tín chỉ.",
      "Giáo dục chuyên nghiệp: 101 tín chỉ (cơ sở ngành, chuyên ngành, tốt nghiệp).",
    ],
    sourceTitle: "CTĐT Chính thức Công nghệ thông tin K2023",
    originalFilename: "CTDT_CNTT_K2023_150_tin_chi.pdf",
    chunkCount: 2,
    pageNumber: 4,
    excerptBefore:
      "Tổng khối lượng kiến thức toàn khóa ngành Công nghệ thông tin K2023 là ",
    excerptHighlight:
      "150 tín chỉ (không gồm GDTC và GDQP-AN), gồm 49 tín chỉ đại cương và 101 tín chỉ chuyên nghiệp.",
    excerptAfter:
      " Sinh viên cần đạt thêm chuẩn đầu ra ngoại ngữ trước khi xét tốt nghiệp.",
  },
  {
    id: "qd-3116",
    tabLabel: "Hạ bậc tốt nghiệp",
    question: "Khi nào sinh viên bị hạ bậc xếp loại tốt nghiệp?",
    answerSummary:
      "QĐ 3116/QĐ-ĐHSPKT (thay thế QĐ 3811, áp dụng từ K2021) giảm một mức hạng Xuất sắc hoặc Giỏi khi gặp một trong hai trường hợp:",
    answerBullets: [
      "Khối lượng học phần phải học lại vượt quá 5% tổng tín chỉ toàn khóa.",
      "Bị kỷ luật từ mức cảnh cáo trở lên trong thời gian học.",
    ],
    sourceTitle: "Quy chế đào tạo trình độ đại học (QĐ 3116)",
    originalFilename: "QD_3116_Quy_che_dao_tao_dai_hoc.pdf",
    chunkCount: 2,
    excerptBefore:
      "Hạng tốt nghiệp loại Xuất sắc và Giỏi bị giảm một mức nếu: ",
    excerptHighlight:
      "khối lượng học phần phải học lại vượt quá 5% tổng tín chỉ toàn khóa, hoặc bị kỷ luật từ mức cảnh cáo trở lên.",
    excerptAfter: " Áp dụng từ khóa tuyển sinh 2021.",
  },
  {
    id: "qd-3239",
    tabLabel: "Chuẩn ngoại ngữ",
    question:
      "Quy định chuẩn đầu ra ngoại ngữ hiện hành áp dụng thế nào, có thay thế quy định cũ không?",
    answerSummary:
      "QĐ 3239/QĐ-ĐHSPKT (03/09/2025) thống nhất quy định quy đổi và công nhận chứng chỉ ngoại ngữ quốc tế.",
    answerBullets: [
      "Thay thế đồng thời QĐ 2930 (2020), QĐ 1238 (2023) và QĐ 3603 (2024).",
      "Xét miễn học phần và chuẩn đầu ra với chứng chỉ còn hạn (không nhận thi trực tuyến).",
    ],
    sourceTitle: "Quy định chuẩn đầu ra ngoại ngữ (QĐ 3239)",
    originalFilename: "QD_3239_Chuan_dau_ra_ngoai_ngu.pdf",
    chunkCount: 2,
    excerptBefore: "Quyết định này có hiệu lực kể từ ngày ký và ",
    excerptHighlight:
      "thay thế QĐ 2930 (2020), QĐ 1238 (2023) và QĐ 3603 (2024).",
    excerptAfter:
      " Chứng chỉ quốc tế còn hạn được đối chiếu bản gốc để xét công nhận.",
  },
];

export const WORKFLOW_STAGES: WorkflowStageItem[] = [
  {
    id: "ai-citation",
    title: "Hỏi đáp AI kèm trích dẫn gốc",
    summary:
      "Truy xuất văn bản đang hiệu lực và mở trang tài liệu được tô sáng.",
    detailHeadline: "Trả lời gắn thẻ nguồn trực tiếp",
    detailDescription:
      "Mỗi câu trả lời đều kèm thẻ nguồn tài liệu để mở ngay trình xem PDF/Markdown và kiểm chứng đoạn khớp.",
    stageNodes: [
      { code: "Bước 1", label: "Câu hỏi học vụ tiếng Việt", tone: "slate" },
      { code: "Bước 2", label: "Tìm đoạn văn bản khớp câu hỏi", tone: "cobalt" },
      { code: "Bước 3", label: "Mở PDF & tô sáng điều khoản", tone: "emerald" },
    ],
    actionLabel: "Mở Chatbot",
    actionType: "chatbot",
  },
  {
    id: "advisor-realtime",
    title: "Tư vấn trực tiếp theo thời gian thực",
    summary:
      "Sinh viên nhắn tin với Tư vấn viên Phòng Đào tạo trên cùng giao diện.",
    detailHeadline: "Chuyển tiếp liền mạch sang Cố vấn phụ trách",
    detailDescription:
      "Dành cho tài khoản Sinh viên khi cần xử lý hồ sơ riêng; đồng bộ tin nhắn thời gian thực và trạng thái đã đọc.",
    stageNodes: [
      { code: "Chọn kênh", label: "Danh bạ Tư vấn viên Phòng Đào tạo", tone: "slate" },
      { code: "Thời gian thực", label: "Nhắn tin hai chiều", tone: "cobalt" },
      { code: "Theo dõi", label: "Lưu lịch sử & trạng thái đã đọc", tone: "emerald" },
    ],
    actionLabel: "Nhắn tin tư vấn",
    actionType: "chat",
  },
  {
    id: "rag-governance",
    title: "Kiểm duyệt kho tài liệu 5 trạng thái",
    summary:
      "Tài liệu mới phải qua xét duyệt trước khi AI sử dụng; tài liệu ngừng dùng được tách riêng.",
    detailHeadline: "Kiểm soát chặt nguồn dữ liệu của AI",
    detailDescription:
      `Tư vấn viên tải tệp PDF/DOCX (tối đa ${MAX_DOCUMENT_SIZE_MB} MB) gửi duyệt; Quản trị viên xét duyệt thêm mới hoặc ngừng sử dụng tài liệu.`,
    stageNodes: [
      { code: "Bước 1", label: "Bản nháp chờ gửi duyệt", tone: "slate" },
      { code: "Bước 2", label: "Đang trích xuất & xử lý nội dung", tone: "cobalt" },
      { code: "Bước 3", label: "Đang hoạt động hoặc đã ngừng dùng", tone: "emerald" },
    ],
    actionLabel: "Vào cổng quản lý",
    actionType: "portal",
  },
];

export const LIFECYCLE_DEMO_STATES: LifecycleDemoState[] = [
  {
    id: "draft-not-indexed",
    lifecycle: "DRAFT",
    rag: "NOT_INDEXED",
    label: "Bản nháp",
    ragLive: false,
    tone: "slate",
    advisorRole:
      `Tải PDF/DOCX (tối đa ${MAX_DOCUMENT_SIZE_MB} MB); được sửa hoặc xóa bản nháp của mình khi chưa có yêu cầu chờ duyệt.`,
    adminRole: "Xem tệp chờ duyệt; xét duyệt thêm mới hoặc từ chối kèm lý do.",
    aiEffect: "Chưa được đưa vào kho tra cứu; AI chưa dùng để trả lời.",
  },
  {
    id: "draft-processing",
    lifecycle: "DRAFT",
    rag: "PROCESSING",
    label: "Đang xử lý",
    ragLive: false,
    tone: "cobalt",
    advisorRole: "Chỉ theo dõi tiến độ (tạm khóa sửa, xóa và gửi yêu cầu mới).",
    adminRole: "Theo dõi tiến trình trích xuất văn bản và chuẩn bị dữ liệu.",
    aiEffect: "Đang trích xuất nội dung; chưa dùng để trả lời cho đến khi hoàn tất.",
  },
  {
    id: "draft-failed",
    lifecycle: "DRAFT",
    rag: "FAILED",
    label: "Lỗi xử lý",
    ragLive: false,
    tone: "amber",
    advisorRole: "Xem trạng thái lỗi (không mở xem hoặc tải tệp đang lỗi).",
    adminRole: "Kiểm tra lỗi và bấm Xử lý lại để chạy lại quá trình xử lý.",
    aiEffect: "Tạm dừng do lỗi xử lý; không phục vụ tra cứu AI.",
  },
  {
    id: "active-ready",
    lifecycle: "ACTIVE",
    rag: "READY",
    label: "Đang hoạt động",
    ragLive: true,
    tone: "emerald",
    advisorRole:
      "Xem tài liệu, tải xuống khi được phép và gửi yêu cầu ngừng sử dụng.",
    adminRole: "Xem tài liệu và xét duyệt yêu cầu ngừng sử dụng.",
    aiEffect:
      "Đang phục vụ tra cứu AI và tô sáng trích dẫn gốc. Khi cần thay thế nội dung, thực hiện thêm tài liệu mới và ngừng sử dụng tài liệu cũ.",
  },
  {
    id: "archived-disabled",
    lifecycle: "ARCHIVED",
    rag: "DISABLED",
    label: "Ngừng dùng",
    ragLive: false,
    tone: "muted",
    advisorRole: "Chỉ xem thông tin lịch sử (khóa sửa và tải tệp).",
    adminRole: "Lưu trữ chỉ đọc đối với văn bản hết hiệu lực.",
    aiEffect: "Đã tách khỏi kho tìm kiếm mới, vẫn giữ trích dẫn ở hội thoại cũ.",
  },
];

export const PUBLIC_REGULATIONS: PublicRegulationItem[] = [
  {
    code: "QĐ 3116/QĐ-ĐHSPKT",
    title: "Quy chế đào tạo trình độ đại học",
    scope: "Hệ đại học · Áp dụng từ K2021 · Thay thế QĐ 3811/QĐ-ĐHSPKT",
    keywords: ["quy chế", "đào tạo", "cảnh báo", "tốt nghiệp", "hạ bậc", "học lại", "3116", "3811"],
    sampleQuestion:
      "Điều kiện xét hạ bậc tốt nghiệp và cảnh báo kết quả học tập theo QĐ 3116/QĐ-ĐHSPKT quy định như thế nào?",
  },
  {
    code: "QĐ 3239/QĐ-ĐHSPKT",
    title: "Chuẩn đầu ra và quy đổi ngoại ngữ",
    scope: "Toàn trường · Thay thế QĐ 2930, 1238, 3603",
    keywords: ["ngoại ngữ", "tiếng anh", "chứng chỉ", "ielts", "toeic", "peic", "cambridge", "chuẩn đầu ra", "tốt nghiệp", "3239"],
    sampleQuestion:
      "Quy định chuẩn đầu ra ngoại ngữ theo QĐ 3239/QĐ-ĐHSPKT thay thế các quyết định nào và công nhận chứng chỉ ra sao?",
  },
  {
    code: "QĐ 3771/QĐ-ĐHSPKT",
    title: "Đào tạo trực tuyến và học phần tích hợp",
    scope: "Hệ đại học · Từ 01/01/2025 · Thay thế QĐ 737, 3495",
    keywords: ["trực tuyến", "online", "tích hợp", "e-learning", "3771"],
    sampleQuestion:
      "Quy định tổ chức đào tạo trực tuyến và học phần tích hợp theo QĐ 3771/QĐ-ĐHSPKT có điểm gì cần lưu ý?",
  },
  {
    code: "QĐ 1826/QĐ-ĐHCNKT",
    title: "Lịch giảng dạy và học tập năm học 2026–2027",
    scope: "Hệ đại học chính quy · Kế hoạch năm học",
    keywords: ["biểu đồ", "kế hoạch", "năm học", "lịch học", "học kỳ", "1826", "2026", "2027"],
    sampleQuestion:
      "Biểu đồ kế hoạch giảng dạy và học tập năm học 2026-2027 theo QĐ 1826 quy định các mốc học kỳ ra sao?",
  },
  {
    code: "TB HK1/2026–2027",
    title: "Đăng ký và chỉnh sửa học phần HK1/2026–2027",
    scope: "Đăng ký học phần trực tuyến qua mạng",
    keywords: ["đăng ký", "học phần", "chỉnh sửa", "rút môn", "dkmh", "hk1", "mạng"],
    sampleQuestion:
      "Kế hoạch đăng ký và chỉnh sửa học phần qua mạng học kỳ 1 năm học 2026-2027 thực hiện theo trình tự nào?",
  },
  {
    code: "CTĐT K2023–K2026",
    title: "Chương trình đào tạo đại học K2023–K2026",
    scope: "44 ngành K2023 & khung K2026 (57 ngành)",
    keywords: ["chương trình đào tạo", "ctđt", "tín chỉ", "cntt", "k2023", "k2026", "ngành", "tốt nghiệp"],
    sampleQuestion:
      "Chương trình đào tạo ngành Công nghệ thông tin K2023 yêu cầu tích lũy bao nhiêu tín chỉ để tốt nghiệp?",
  },
];
