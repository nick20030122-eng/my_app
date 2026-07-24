import "./globals.css";
import type { Metadata } from "next";

// 브라우저 탭 제목·설명 (한국어 서비스)
export const metadata: Metadata = {
  title: "생활법률 쉬운 검색",
  description: "법을 몰라도, 일상 언어로 검색하세요",
};

// 모든 페이지를 감싸는 최상위 레이아웃
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
