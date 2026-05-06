import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "家庭学习辅导平台",
  description: "AI驱动的家庭孩子学习辅导平台",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gray-50">{children}</body>
    </html>
  );
}
