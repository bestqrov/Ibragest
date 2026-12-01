import "server-only";
import { cookies } from "next/headers";
import { ARABIC_ENABLED, LANG_COOKIE, dictionaries, isLang, type Lang } from "./dictionaries";

export async function getLang(): Promise<Lang> {
  if (!ARABIC_ENABLED) return "fr";
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "fr";
}

export async function getDict() {
  const lang = await getLang();
  return { lang, t: dictionaries[lang] };
}
