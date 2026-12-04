import { dashAr, dashFr } from "./dash";
import { importerAr, importerFr, labelsAr, labelsFr } from "./tools";
import { commonAr, commonFr } from "./common";
import { modulesAr, modulesFr } from "./modules";
import { caisseAr, caisseFr } from "./caisse";
import { articlesAr, articlesFr } from "./articles";
export const LANGS = ["fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = "ibragest_lang";
/** Arabe masqué pour l'instant (traductions conservées). Passer à true pour le réactiver. */
export const ARABIC_ENABLED = false;

export const MODULES = [
  "caisse", "ventes", "achats", "clients", "fournisseurs", "articles", "stock",
  "entree-stock", "sortie-stock", "depenses", "journal", "statistiques", "utilisateurs", "parametres", "a-propos",
] as const;
export type ModuleKey = (typeof MODULES)[number];

const fr = {
  app: { name: "IbraGest", tagline: "Gestion commerciale" },
  nav: {
    home: "Accueil", groupSales: "Ventes & achats", groupData: "Données", groupStock: "Stock", groupAdmin: "Administration",
    logout: "Déconnexion", menu: "Menu", close: "Fermer",
  },
  modules: {
    caisse: "Caisse", ventes: "Ventes", achats: "Achats", clients: "Clients", fournisseurs: "Fournisseurs",
    articles: "Produits", stock: "Stock", "entree-stock": "Entrée en stock", "sortie-stock": "Sortie de stock",
    depenses: "Dépenses", journal: "Journal de caisse", statistiques: "Statistiques", utilisateurs: "Utilisateurs", parametres: "Paramètres", "a-propos": "À propos",
  } satisfies Record<ModuleKey, string>,
  home: { title: "Accueil", welcome: "Bienvenue, {name}", subtitle: "Choisissez un module pour commencer.", todaySales: "Ventes du jour", todayCount: "Nombre de ventes aujourd'hui" },
  wip: { title: "Module en cours de construction", body: "Cette partie sera disponible dans une prochaine étape." },
  theme: { dark: "Mode sombre", light: "Mode clair", next: "Prochaine prière" },
  about: { version: "Version", rights: "Tous droits réservés", body: "Application cloud de gestion commerciale : caisse, articles, stock, achats, ventes et dépenses." },
  login: {
    title: "Connexion", subtitle: "Entrez vos identifiants pour continuer.", username: "Nom d'utilisateur",
    password: "Mot de passe", submit: "Se connecter", pending: "Connexion…",
    invalid: "Nom d'utilisateur ou mot de passe incorrect.", required: "Veuillez remplir tous les champs.",
    server: "Impossible de joindre la base de données. Réessayez.",
  },
  setup: {
    title: "Créer le compte administrateur", subtitle: "Première utilisation : créez le compte principal.",
    fullName: "Nom complet", confirm: "Confirmer le mot de passe", submit: "Créer le compte",
    mismatch: "Les mots de passe ne correspondent pas.", short: "Le mot de passe doit contenir au moins 8 caractères.",
    usernameRule: "Nom d'utilisateur : 3 à 30 caractères (lettres, chiffres, . _ -).",
  },
  lang: { label: "Langue", fr: "Français", ar: "العربية" },
  articles: articlesFr,
  caisse: caisseFr,
  dash: dashFr,
  labels: labelsFr,
  importer: importerFr,
  common: commonFr,
  ...modulesFr,
};

export type Dict = typeof fr;

const ar: Dict = {
  app: { name: "IbraGest", tagline: "التسيير التجاري" },
  nav: {
    home: "الرئيسية", groupSales: "المبيعات والمشتريات", groupData: "البيانات", groupStock: "المخزون", groupAdmin: "الإدارة",
    logout: "تسجيل الخروج", menu: "القائمة", close: "إغلاق",
  },
  modules: {
    caisse: "الصندوق", ventes: "المبيعات", achats: "المشتريات", clients: "الزبناء", fournisseurs: "الموردون",
    articles: "المنتجات", stock: "المخزون", "entree-stock": "إدخال المخزون", "sortie-stock": "إخراج المخزون",
    depenses: "المصاريف", journal: "يومية الصندوق", statistiques: "الإحصائيات", utilisateurs: "المستخدمون", parametres: "الإعدادات", "a-propos": "حول البرنامج",
  },
  home: { title: "الرئيسية", welcome: "مرحباً، {name}", subtitle: "اختر وحدة للبدء.", todaySales: "مبيعات اليوم", todayCount: "عدد البيوع اليوم" },
  wip: { title: "هذه الوحدة قيد الإنجاز", body: "سيتم توفير هذا الجزء في مرحلة قادمة." },
  theme: { dark: "الوضع الليلي", light: "الوضع النهاري", next: "الصلاة القادمة" },
  about: { version: "الإصدار", rights: "جميع الحقوق محفوظة", body: "تطبيق سحابي للتسيير التجاري: الصندوق، المنتجات، المخزون، المشتريات، المبيعات والمصاريف." },
  login: {
    title: "تسجيل الدخول", subtitle: "أدخل بيانات الدخول للمتابعة.", username: "اسم المستخدم",
    password: "كلمة المرور", submit: "دخول", pending: "جارٍ الدخول…",
    invalid: "اسم المستخدم أو كلمة المرور غير صحيحة.", required: "يرجى ملء جميع الحقول.",
    server: "تعذر الاتصال بقاعدة البيانات. حاول مرة أخرى.",
  },
  setup: {
    title: "إنشاء حساب المدير", subtitle: "الاستعمال الأول: أنشئ الحساب الرئيسي.",
    fullName: "الاسم الكامل", confirm: "تأكيد كلمة المرور", submit: "إنشاء الحساب",
    mismatch: "كلمتا المرور غير متطابقتين.", short: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    usernameRule: "اسم المستخدم: من 3 إلى 30 حرفاً (حروف، أرقام، . _ -).",
  },
  lang: { label: "اللغة", fr: "Français", ar: "العربية" },
  articles: articlesAr,
  caisse: caisseAr,
  dash: dashAr,
  labels: labelsAr,
  importer: importerAr,
  common: commonAr,
  ...modulesAr,
};

export const dictionaries: Record<Lang, Dict> = { fr, ar };
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const dirOf = (l: Lang) => (l === "ar" ? "rtl" : "ltr");
export const fmt = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
