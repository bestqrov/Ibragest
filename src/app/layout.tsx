import type { Metadata } from "next";
import { Inter, Roboto, Open_Sans, Cairo, Tajawal, Noto_Kufi_Arabic, Almarai } from "next/font/google";
import { getLang } from "@/i18n/server";
import { dirOf } from "@/i18n/dictionaries";
import { getSettings } from "@/lib/settings";
import { DEFAULT_SETTINGS } from "@/models/Settings";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });
const opensans = Open_Sans({ subsets: ["latin"], variable: "--font-opensans" });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo" });
const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-tajawal" });
const kufi = Noto_Kufi_Arabic({ subsets: ["arabic"], variable: "--font-kufi" });
const almarai = Almarai({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-almarai" });
const fontVars = [inter, roboto, opensans, cairo, tajawal, kufi, almarai].map((f) => f.variable).join(" ");

export const metadata: Metadata = { title: "IbraGest", description: "Gestion commerciale" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  let { fontFamily, fontSize } = DEFAULT_SETTINGS;
  try { ({ fontFamily, fontSize } = await getSettings()); } catch { /* DB indisponible: valeurs par défaut */ }
  const style = { "--font-user": `var(--font-${fontFamily})`, fontSize: `${fontSize}%` } as React.CSSProperties;
  return (
    <html lang={lang} dir={dirOf(lang)} className={fontVars} style={style}>
      <body className="antialiased"><RegisterSW />{children}</body>
    </html>
  );
}
