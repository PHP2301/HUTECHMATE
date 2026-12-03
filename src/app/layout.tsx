import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "UniMate — Kết nối nhóm đồ án & học vượt",
    template: "%s | UniMate",
  },
  description:
    "Nền tảng độc lập hỗ trợ sinh viên tìm đồng đội làm đồ án chuyên ngành, đồ án tốt nghiệp và tập hợp nhu cầu mở lớp học vượt.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] antialiased selection:bg-[#DBEAFE] selection:text-[#1E3A8A]">
        {children}
      </body>
    </html>
  );
}
