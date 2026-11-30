/** Catalogue des charges courantes d'un commerce au Maroc. La valeur enregistrée est le libellé français (compatible avec les anciennes dépenses). */
export type ExpenseType = { fr: string; ar: string; icon: string };
export type ExpenseGroup = { fr: string; ar: string; color: string; items: ExpenseType[] };

export const EXPENSE_GROUPS: ExpenseGroup[] = [
  { fr: "Local et services", ar: "المحل والخدمات", color: "blue", items: [
    { fr: "Loyer", ar: "الكراء", icon: "home" },
    { fr: "Électricité", ar: "الكهرباء", icon: "zap" },
    { fr: "Eau", ar: "الماء", icon: "droplet" },
    { fr: "Internet", ar: "الإنترنت", icon: "wifi" },
    { fr: "Téléphone / Recharge", ar: "الهاتف / التعبئة", icon: "phone" },
    { fr: "Syndic / Charges immeuble", ar: "السانديك / تكاليف العمارة", icon: "building" },
    { fr: "Gardiennage", ar: "الحراسة", icon: "shield" },
    { fr: "Nettoyage", ar: "التنظيف", icon: "sparkles" },
  ] },
  { fr: "Personnel", ar: "المستخدمون", color: "violet", items: [
    { fr: "Salaires", ar: "الأجور", icon: "users" },
    { fr: "CNSS", ar: "الضمان الاجتماعي CNSS", icon: "badge" },
    { fr: "AMO", ar: "التأمين الإجباري عن المرض AMO", icon: "heart" },
    { fr: "Primes / Avances", ar: "المنح / التسبيقات", icon: "gift" },
    { fr: "Repas personnel", ar: "وجبات المستخدمين", icon: "utensils" },
  ] },
  { fr: "Impôts et taxes", ar: "الضرائب والرسوم", color: "red", items: [
    { fr: "TVA", ar: "الضريبة على القيمة المضافة TVA", icon: "percent" },
    { fr: "IS / IR", ar: "الضريبة على الشركات / الدخل", icon: "landmark" },
    { fr: "Taxe professionnelle", ar: "الرسم المهني (الباتانتا)", icon: "file" },
    { fr: "Taxe de services communaux", ar: "رسم الخدمات الجماعية", icon: "building" },
    { fr: "Timbres fiscaux", ar: "الطوابع الجبائية", icon: "stamp" },
    { fr: "Droits d'enregistrement", ar: "رسوم التسجيل", icon: "file" },
  ] },
  { fr: "Banque", ar: "البنك", color: "cyan", items: [
    { fr: "Frais bancaires", ar: "مصاريف بنكية", icon: "bank" },
    { fr: "Commission TPE", ar: "عمولة جهاز الأداء TPE", icon: "card" },
    { fr: "Remboursement crédit", ar: "تسديد القرض", icon: "repeat" },
  ] },
  { fr: "Transport", ar: "النقل", color: "amber", items: [
    { fr: "Carburant", ar: "الوقود (ليصانص / المازوط)", icon: "fuel" },
    { fr: "Transport / Taxi", ar: "النقل / الطاكسي", icon: "car" },
    { fr: "Livraison / Messagerie", ar: "التوصيل / أمانة", icon: "truck" },
    { fr: "Entretien véhicule", ar: "صيانة السيارة", icon: "wrench" },
    { fr: "Vignette", ar: "الضريبة على السيارات (لافينييت)", icon: "stamp" },
    { fr: "Assurance véhicule", ar: "تأمين السيارة", icon: "shield" },
    { fr: "Parking", ar: "الباركينغ", icon: "parking" },
  ] },
  { fr: "Fonctionnement", ar: "التسيير", color: "emerald", items: [
    { fr: "Fournitures de bureau", ar: "لوازم المكتب", icon: "paperclip" },
    { fr: "Papier / Encre / Toner", ar: "الورق / الحبر / التونر", icon: "printer" },
    { fr: "Entretien et réparations", ar: "الصيانة والإصلاح", icon: "wrench" },
    { fr: "Matériel informatique", ar: "المعدات المعلوماتية", icon: "monitor" },
    { fr: "Logiciels / Abonnements", ar: "البرامج / الاشتراكات", icon: "cloud" },
    { fr: "Publicité", ar: "الإشهار", icon: "megaphone" },
    { fr: "Emballages / Sacs", ar: "التغليف / الأكياس", icon: "package" },
    { fr: "Assurance local", ar: "تأمين المحل", icon: "shield" },
  ] },
  { fr: "Honoraires", ar: "الأتعاب", color: "slate", items: [
    { fr: "Comptable / Fiduciaire", ar: "المحاسب / الفيديسيار", icon: "calculator" },
    { fr: "Avocat / Notaire", ar: "المحامي / الموثق", icon: "scale" },
  ] },
  { fr: "Divers", ar: "متفرقات", color: "orange", items: [
    { fr: "Café / Thé / Eau", ar: "القهوة / الأتاي / الماء", icon: "coffee" },
    { fr: "Dons / Zakat", ar: "التبرعات / الزكاة", icon: "hand" },
    { fr: "Cadeaux clients", ar: "هدايا الزبناء", icon: "gift" },
    { fr: "Autre", ar: "أخرى", icon: "more" },
  ] },
];

const AR = new Map(EXPENSE_GROUPS.flatMap((g) => g.items.map((i) => [i.fr, i.ar] as const)));
/** Libellé à afficher : traduit en arabe si la catégorie fait partie du catalogue. */
export const categoryLabel = (c: string, lang: string) => (lang === "ar" ? AR.get(c) ?? c : c);
