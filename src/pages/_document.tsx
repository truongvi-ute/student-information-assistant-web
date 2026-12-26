import { Html, Head, Main, NextScript } from "next/document";
import { beVietnamPro, sourceSans3 } from "@/styles/fonts";

export default function Document() {
  return (
    <Html lang="vi" className={`${sourceSans3.variable} ${beVietnamPro.variable}`}>
      <Head>
        <meta charSet="utf-8" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <meta name="theme-color" content="#0B1A33" />
      </Head>
      <body className="font-sans antialiased bg-[#F6F8FC] text-[#0B1A33]">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
