export const labelsFr = {
  title: "Étiquettes code-barres et prix", empty: "Ajoutez des articles à imprimer.", copies: "Copies", format: "Format",
  type: "Type d'étiquette", barcodeLabel: "Code-barres", priceLabel: "Prix seul", showName: "Afficher la désignation",
  showPrice: "Afficher le prix", count: "étiquette(s)", print: "Imprimer", preview: "L'aperçu des étiquettes s'affiche ici.",
  printHint: "Dans la fenêtre d'impression, choisissez « Échelle 100 % » et sans marges ajoutées.", button: "Étiquettes",
};
export const labelsAr: typeof labelsFr = {
  title: "ملصقات الباركود والأثمنة", empty: "أضف منتجات للطباعة.", copies: "عدد النسخ", format: "الصيغة",
  type: "نوع الملصق", barcodeLabel: "باركود", priceLabel: "الثمن فقط", showName: "إظهار اسم المنتج",
  showPrice: "إظهار الثمن", count: "ملصق", print: "طباعة", preview: "تظهر معاينة الملصقات هنا.",
  printHint: "في نافذة الطباعة اختر « المقياس 100% » وبدون هوامش إضافية.", button: "الملصقات",
};

const fieldsFr = {
  name: "Désignation / Nom", reference: "Référence", code: "Code", family: "Famille", purchasePrice: "Prix d'achat",
  sellingPrice: "Prix de vente (détail)", quantity: "Quantité en stock", alertQuantity: "Qté d'alerte", packQuantity: "Qté par colis",
  barcode: "Code-barres", packBarcode: "Code-barres colis", activity: "Activité", phone: "Téléphone", address: "Adresse",
  email: "E-mail", taxIds: "ICE / IF / RC", balance: "Solde (dette)",
};
export const importerFr = {
  title: "Importer depuis Excel", button: "Importer Excel",
  kinds: { products: "Articles", clients: "Clients", suppliers: "Fournisseurs" },
  choose: "Choisir un fichier Excel ou CSV", formats: ".xlsx, .xls, .csv — la première feuille est lue.",
  readError: "Impossible de lire ce fichier.", nameRequired: "Associez au moins la colonne « Désignation / Nom ».",
  headerRow: "Ligne des titres", headerHint: "Les données commencent à la ligne suivante.", rows: "{n} ligne(s) de données",
  mapping: "Correspondance des colonnes", ignore: "— Ignorer —", column: "Colonne", fields: fieldsFr,
  update: "Mettre à jour les fiches existantes (même code-barres, référence ou nom)", updateStock: "Remplacer aussi la quantité en stock des articles existants",
  preview: "Aperçu (8 premières lignes)", start: "Importer {n} ligne(s)", running: "Import en cours…",
  done: "Terminé : {c} créé(s), {u} mis à jour, {s} ignoré(s), {e} erreur(s).", line: "Ligne", open: "Voir la liste",
};
export const importerAr: typeof importerFr = {
  title: "الاستيراد من Excel", button: "استيراد Excel",
  kinds: { products: "المنتجات", clients: "الزبناء", suppliers: "الموردون" },
  choose: "اختر ملف Excel أو CSV", formats: ".xlsx, .xls, .csv — تُقرأ الورقة الأولى.",
  readError: "تعذرت قراءة هذا الملف.", nameRequired: "اربط على الأقل عمود « الاسم ».",
  headerRow: "سطر العناوين", headerHint: "البيانات تبدأ من السطر الموالي.", rows: "{n} سطر بيانات",
  mapping: "ربط الأعمدة", ignore: "— تجاهل —", column: "عمود",
  fields: {
    name: "الاسم / التسمية", reference: "المرجع", code: "الرمز", family: "العائلة", purchasePrice: "ثمن الشراء",
    sellingPrice: "ثمن البيع", quantity: "الكمية في المخزون", alertQuantity: "كمية التنبيه", packQuantity: "الكمية في الطرد",
    barcode: "الباركود", packBarcode: "باركود الطرد", activity: "النشاط", phone: "الهاتف", address: "العنوان",
    email: "البريد الإلكتروني", taxIds: "ICE / IF / RC", balance: "الرصيد (الدين)",
  },
  update: "تحديث البطاقات الموجودة (نفس الباركود أو المرجع أو الاسم)", updateStock: "استبدال كمية المخزون للمنتجات الموجودة أيضاً",
  preview: "معاينة (أول 8 أسطر)", start: "استيراد {n} سطر", running: "جارٍ الاستيراد…",
  done: "انتهى: {c} جديد، {u} محدّث، {s} متجاهل، {e} خطأ.", line: "السطر", open: "عرض القائمة",
};
