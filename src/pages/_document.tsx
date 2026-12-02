import { Html, Head, Main, NextScript } from "next/document";
import { beVietnamPro, sourceSans3 } from "@/styles/fonts";

export default function Document() {
  return (
    <Html lang="vi" className={`${sourceSans3.variable} ${beVietnamPro.variable}`}>
      <Head>
        <meta charSet="utf-8" />
      </Head>
      <body className="font-sans antialiased bg-[#F6F8FC] text-[#0B1A33]">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
