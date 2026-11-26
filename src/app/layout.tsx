import type { Metadata } from "next";
import { Inter, Noto_Kufi_Arabic } from "next/font/google";
import { getLang } from "@/i18n/server";
import { dirOf } from "@/i18n/dictionaries";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const kufi = Noto_Kufi_Arabic({ subsets: ["arabic"], variable: "--font-kufi" });

export const metadata: Metadata = { title: "IbraGest", description: "Gestion commerciale" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${inter.variable} ${kufi.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
