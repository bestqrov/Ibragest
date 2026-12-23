import type { Metadata } from "next";
import { getLang } from "@/i18n/server";
import { dirOf } from "@/i18n/dictionaries";
import { getSettings } from "@/lib/settings";
import { DEFAULT_SETTINGS } from "@/models/Settings";
import { RegisterSW } from "@/components/RegisterSW";
import { InstallPrompt } from "@/components/InstallPrompt";
// Polices installées avec npm (fontsource) : le build ne dépend plus de Google Fonts, qui échouait parfois sur le serveur.
import "@fontsource-variable/inter";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/cairo";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource-variable/noto-kufi-arabic";
import "@fontsource/almarai/400.css";
import "@fontsource/almarai/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "IbraGest", description: "Gestion commerciale",
  // iPhone : icône et plein écran quand on l'ajoute à l'écran d'accueil (Safari ou Chrome)
  appleWebApp: { capable: true, title: "IbraGest", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: [{ url: "/icons/icon-192.png", sizes: "180x180" }] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  let { fontFamily, fontSize } = DEFAULT_SETTINGS;
  try { ({ fontFamily, fontSize } = await getSettings()); } catch { /* DB indisponible: valeurs par défaut */ }
  const style = { "--font-user": `var(--font-${fontFamily})`, fontSize: `${fontSize}%` } as React.CSSProperties;
  return (
    <html lang={lang} dir={dirOf(lang)} style={style}>
      <body className="antialiased"><RegisterSW /><InstallPrompt />{children}</body>
    </html>
  );
}
