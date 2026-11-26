export const commonFr = {
  save: "Enregistrer", saving: "Enregistrement…", cancel: "Annuler", edit: "Modifier", add: "Ajouter", remove: "Supprimer", close: "Fermer",
  search: "Rechercher", filter: "Filtrer", reset: "Réinitialiser", all: "Tous", from: "Du", to: "Au", print: "Imprimer", back: "Retour",
  prev: "Précédent", next: "Suivant", pageOf: "Page {p} sur {n}", results: "{n} résultat(s)", empty: "Aucune donnée pour le moment.",
  noResult: "Aucun résultat.", saved: "Enregistré avec succès.", formError: "Veuillez corriger les champs signalés.",
  serverError: "Erreur serveur. Réessayez.", confirmDelete: "Confirmer la suppression ?", yes: "Oui", no: "Non",
  date: "Date", number: "N°", total: "Total", amount: "Montant", status: "Statut", note: "Remarque", actions: "Actions",
  paid: "Payé", remaining: "Reste", method: "Mode de paiement", reference: "Référence", product: "Produit", quantity: "Quantité",
  unitPrice: "Prix unitaire", by: "Par", optional: "Optionnel", details: "Détails", none: "—",
  methods: { cash: "Espèces", card: "Carte", check: "Chèque", transfer: "Virement", other: "Autre" },
  err: {
    required: "Champ obligatoire.", invalidNumber: "Nombre invalide.", duplicate: "Cette valeur existe déjà.",
    short: "8 caractères minimum.", usernameRule: "3 à 30 caractères : lettres, chiffres, . _ -",
    lastAdmin: "Impossible : il doit rester au moins un administrateur actif (et vous ne pouvez pas vous retirer ce rôle).",
  },
  forbidden: { title: "Accès refusé", body: "Vous n'avez pas la permission d'accéder à cette page. Contactez l'administrateur." },
};

export const commonAr: typeof commonFr = {
  save: "حفظ", saving: "جارٍ الحفظ…", cancel: "إلغاء", edit: "تعديل", add: "إضافة", remove: "حذف", close: "إغلاق",
  search: "بحث", filter: "تصفية", reset: "إعادة تعيين", all: "الكل", from: "من", to: "إلى", print: "طباعة", back: "رجوع",
  prev: "السابق", next: "التالي", pageOf: "الصفحة {p} من {n}", results: "{n} نتيجة", empty: "لا توجد بيانات بعد.",
  noResult: "لا توجد نتائج.", saved: "تم الحفظ بنجاح.", formError: "يرجى تصحيح الحقول المشار إليها.",
  serverError: "خطأ في الخادم. حاول مرة أخرى.", confirmDelete: "تأكيد الحذف؟", yes: "نعم", no: "لا",
  date: "التاريخ", number: "الرقم", total: "المجموع", amount: "المبلغ", status: "الحالة", note: "ملاحظة", actions: "إجراءات",
  paid: "المدفوع", remaining: "المتبقي", method: "طريقة الأداء", reference: "المرجع", product: "المنتج", quantity: "الكمية",
  unitPrice: "ثمن الوحدة", by: "بواسطة", optional: "اختياري", details: "التفاصيل", none: "—",
  methods: { cash: "نقداً", card: "بطاقة", check: "شيك", transfer: "تحويل", other: "أخرى" },
  err: {
    required: "حقل إجباري.", invalidNumber: "رقم غير صالح.", duplicate: "هذه القيمة موجودة من قبل.",
    short: "8 أحرف على الأقل.", usernameRule: "من 3 إلى 30 حرفاً: حروف، أرقام، . _ -",
    lastAdmin: "غير ممكن: يجب أن يبقى مدير نشط واحد على الأقل (ولا يمكنك سحب هذا الدور من نفسك).",
  },
  forbidden: { title: "الدخول مرفوض", body: "ليست لديك صلاحية الدخول إلى هذه الصفحة. تواصل مع المدير." },
};
