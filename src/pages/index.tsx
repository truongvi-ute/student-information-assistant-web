import React from "react";
import Head from "next/head";
import { HomeView } from "@/components/home/HomeView";

export default function HomePage() {
  return (
    <>
      <Head>
        <title>SIA | Trợ lý thông tin sinh viên HCMUTE</title>
        <meta
          name="description"
          content="Tra cứu quy chế đào tạo, chuẩn đầu ra ngoại ngữ và chương trình học kèm nguồn trích dẫn. Trao đổi trực tiếp với tư vấn viên HCMUTE."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <HomeView />
    </>
  );
}