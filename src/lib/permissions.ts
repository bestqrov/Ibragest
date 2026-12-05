export const PERMISSIONS = [
  "accessCaisse", "editPrice", "giveDiscount", "makeReturn",
  "viewSales", "cancelSales", "manageClients",
  "viewProducts", "manageProducts", "viewPurchasePrices", "viewStock", "manageStock",
  "managePurchases", "manageExpenses", "viewJournal", "viewStatistics",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Regroupement des droits dans la fiche utilisateur. */
export const PERMISSION_GROUPS: { key: "caisse" | "ventes" | "articles" | "gestion"; perms: Permission[] }[] = [
  { key: "caisse", perms: ["accessCaisse", "editPrice", "giveDiscount", "makeReturn"] },
  { key: "ventes", perms: ["viewSales", "cancelSales", "manageClients"] },
  { key: "articles", perms: ["viewProducts", "manageProducts", "viewPurchasePrices", "viewStock", "manageStock"] },
  { key: "gestion", perms: ["managePurchases", "manageExpenses", "viewJournal", "viewStatistics"] },
];

/** Droits ajoutés après coup : valeur pour un compte enregistré avant leur création (rien n'est retiré aux comptes existants). */
export function resolvePermissions(stored: Partial<Record<Permission, boolean>> | null | undefined): Record<Permission, boolean> {
  const s = stored ?? {};
  const legacy: Partial<Record<Permission, boolean>> = {
    accessCaisse: true, makeReturn: true, viewSales: true, manageClients: true, viewProducts: true, viewStock: true,
    giveDiscount: Boolean(s.editPrice), viewJournal: Boolean(s.viewStatistics), cancelSales: false,
  };
  return Object.fromEntries(PERMISSIONS.map((p) => [p, typeof s[p] === "boolean" ? s[p] : Boolean(legacy[p])])) as Record<Permission, boolean>;
}
