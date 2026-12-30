import type { Metadata } from "next";
import { Be_Vietnam_Pro, Fira_Code } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { PreferencesProvider } from "@/lib/preferences/context";
import { getServerPreferences } from "@/lib/preferences/server";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-fira-code",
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { theme, locale } = await getServerPreferences();

  return (
    <html
      lang={locale}
      data-theme={theme}
      className={`${beVietnamPro.variable} ${firaCode.variable}`}
      style={{ colorScheme: theme }}
    >
      <body className="min-h-screen bg-bg font-sans text-text-primary antialiased selection:bg-primary-container selection:text-primary-hover">
        <PreferencesProvider initialTheme={theme} initialLocale={locale}>
          <ToastProvider>{children}</ToastProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
