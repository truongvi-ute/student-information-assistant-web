import Head from "next/head";
import { AdvisorDocumentsView } from "@/components/advisor/AdvisorDocumentsView";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Trang quản lý tài liệu và gửi yêu cầu xét duyệt RAG dành cho Tư vấn viên (UC09).
 */
export default function AdvisorDocumentsPage() {
  const { user } = useAuth();
  return (
    <>
      <Head>
        <title>Quản lý yêu cầu tài liệu | UTEChatBot HCMUTE</title>
        <meta
          name="description"
          content="Tải lên tài liệu nháp (.pdf, .docx) và gửi yêu cầu xét duyệt bổ sung nguồn tri thức RAG."
        />
      </Head>
      <AdvisorDocumentsView key={user?.id} />
    </>
  );
}

