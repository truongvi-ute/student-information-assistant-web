import React from "react";
import Head from "next/head";
import { HomeView } from "@/components/home/HomeView";

export default function HomePage() {
  return (
    <>
      <Head>
        <title>UTEChatBot | Trợ lý thông tin sinh viên HCMUTE</title>
        <meta
          name="description"
          content="Tra cứu quy chế đào tạo, chuẩn đầu ra ngoại ngữ, chương trình học và kết nối cố vấn học tập HCMUTE kèm trích dẫn văn bản gốc."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <HomeView />
    </>
  );
}