/** Heures de prière (méthode du ministère des Habous : Fajr 19°, Icha 17°, Asr malékite, +5 min Dhuhr/Maghrib). Calcul local, sans Internet. */
export const CITIES: Record<string, { fr: string; ar: string; lat: number; lng: number }> = {
  casablanca: { fr: "Casablanca", ar: "الدار البيضاء", lat: 33.5731, lng: -7.5898 },
  rabat: { fr: "Rabat", ar: "الرباط", lat: 34.0209, lng: -6.8416 },
  fes: { fr: "Fès", ar: "فاس", lat: 34.0331, lng: -5.0003 },
  marrakech: { fr: "Marrakech", ar: "مراكش", lat: 31.6295, lng: -7.9811 },
  tanger: { fr: "Tanger", ar: "طنجة", lat: 35.7595, lng: -5.834 },
  meknes: { fr: "Meknès", ar: "مكناس", lat: 33.8935, lng: -5.5473 },
  agadir: { fr: "Agadir", ar: "أكادير", lat: 30.4278, lng: -9.5981 },
  oujda: { fr: "Oujda", ar: "وجدة", lat: 34.6814, lng: -1.9086 },
  kenitra: { fr: "Kénitra", ar: "القنيطرة", lat: 34.261, lng: -6.5802 },
  tetouan: { fr: "Tétouan", ar: "تطوان", lat: 35.5785, lng: -5.3684 },
  safi: { fr: "Safi", ar: "آسفي", lat: 32.2994, lng: -9.2372 },
  eljadida: { fr: "El Jadida", ar: "الجديدة", lat: 33.2316, lng: -8.5007 },
  beni_mellal: { fr: "Béni Mellal", ar: "بني ملال", lat: 32.3373, lng: -6.3498 },
  nador: { fr: "Nador", ar: "الناظور", lat: 35.1681, lng: -2.9335 },
  khouribga: { fr: "Khouribga", ar: "خريبكة", lat: 32.8811, lng: -6.9063 },
  settat: { fr: "Settat", ar: "سطات", lat: 33.001, lng: -7.6166 },
  taza: { fr: "Taza", ar: "تازة", lat: 34.2133, lng: -4.0103 },
  errachidia: { fr: "Errachidia", ar: "الراشيدية", lat: 31.9314, lng: -4.4244 },
  ouarzazate: { fr: "Ouarzazate", ar: "ورزازات", lat: 30.9189, lng: -6.8934 },
  laayoune: { fr: "Laâyoune", ar: "العيون", lat: 27.1253, lng: -13.1625 },
  dakhla: { fr: "Dakhla", ar: "الداخلة", lat: 23.6848, lng: -15.958 },
};
export const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerKey = (typeof PRAYERS)[number];

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const fix = (a: number, b: number) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

/** Heures (en minutes depuis minuit, heure locale du navigateur) pour la date donnée. */
export function prayerTimes(date: Date, lat: number, lng: number): Record<PrayerKey, number> {
  const tz = -date.getTimezoneOffset() / 60;
  const jd = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) / 86400000 + 2440587.5;
  const d = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360);
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360);
  const e = 23.439 - 0.00000036 * d;
  const ra = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24);
  const decl = deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L))));
  const eqt = q / 15 - ra;
  const dhuhr = 12 + tz - lng / 15 - (eqt > 12 ? eqt - 24 : eqt < -12 ? eqt + 24 : eqt);
  const T = (alt: number) => deg(Math.acos((Math.sin(rad(alt)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat))))) / 15;
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - decl))))));
  const h = { fajr: dhuhr - T(-19), dhuhr: dhuhr + 5 / 60, asr: dhuhr + T(asrAlt), maghrib: dhuhr + T(-0.833) + 5 / 60, isha: dhuhr + T(-17) };
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, Math.round(v * 60)])) as Record<PrayerKey, number>;
}

/** Prochaine prière à partir de maintenant (passe au Fajr du lendemain après l'Icha). */
export function nextPrayer(now: Date, lat: number, lng: number): { key: PrayerKey; at: Date } {
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = prayerTimes(now, lat, lng);
  for (const k of PRAYERS) if (today[k] > mins) return { key: k, at: atMinutes(now, today[k]) };
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { key: "fajr", at: atMinutes(tomorrow, prayerTimes(tomorrow, lat, lng).fajr) };
}
const atMinutes = (day: Date, m: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m);
