import Head from "next/head";
import { AdminDocumentsView } from "@/components/admin/AdminDocumentsView";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Trang quản lý kho tài liệu đào tạo và xét duyệt yêu cầu RAG dành cho Quản trị viên (UC10).
 */
export default function AdminDocumentsPage() {
  const { user } = useAuth();
  return (
    <>
      <Head>
        <title>Quản lý kho tài liệu | UTEChatBot HCMUTE</title>
        <meta
          name="description"
          content="Quản lý kho tài liệu đào tạo RAG và xét duyệt các yêu cầu thay đổi từ Tư vấn viên."
        />
      </Head>
      <AdminDocumentsView key={user?.id} />
    </>
  );
}

