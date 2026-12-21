import type { Dict, ModuleKey } from "@/i18n/dictionaries";
import type { Permission } from "@/models/User";

export const NAV_GROUPS: { label: keyof Dict["nav"] | null; items: ModuleKey[] }[] = [
  { label: null, items: ["caisse"] },
  { label: "groupSales", items: ["ventes", "achats", "depenses", "journal"] },
  { label: "groupStock", items: ["articles", "stock", "entree-stock", "sortie-stock"] },
  { label: "groupData", items: ["clients", "fournisseurs", "statistiques"] },
  { label: "groupAdmin", items: ["utilisateurs", "parametres", "a-propos"] },
];

/** Modules de la barre d'outils du haut, dans l'ordre de l'ancien Gesfots. Les autres restent accessibles depuis le tableau de bord. */
export const TOP_BAR: ModuleKey[] = ["articles", "ventes", "achats", "clients", "fournisseurs", "stock", "depenses", "caisse", "statistiques", "parametres", "utilisateurs", "a-propos"];

/** Droit requis pour voir chaque module (absent = tout utilisateur connecté). */
export const MODULE_ACCESS: Partial<Record<ModuleKey, Permission | "admin">> = {
  caisse: "accessCaisse", ventes: "viewSales", clients: "manageClients", articles: "viewProducts", stock: "viewStock",
  achats: "managePurchases", fournisseurs: "managePurchases", depenses: "manageExpenses",
  "entree-stock": "manageStock", "sortie-stock": "manageStock", journal: "viewJournal", statistiques: "viewStatistics",
  utilisateurs: "admin", parametres: "admin",
};

/** Droit requis par chemin d'URL (pages hors barre comprises) : vérifié dans le layout pour chaque page. */
const PATH_ACCESS: [string, Permission | "admin"][] = [
  ["/caisse", "accessCaisse"], ["/ventes", "viewSales"], ["/factures", "viewSales"], ["/reglements", "viewSales"], ["/clients", "manageClients"],
  ["/articles", "viewProducts"], ["/etiquettes", "viewProducts"], ["/stock", "viewStock"], ["/inventaire", "viewStock"],
  ["/journal", "viewJournal"], ["/recette", "viewSales"],
];
export function pathAllowed(path: string, role: "admin" | "user", perms: Record<Permission, boolean>) {
  if (role === "admin") return true;
  const hit = PATH_ACCESS.find(([p]) => path === p || path.startsWith(p + "/"));
  return !hit || (hit[1] !== "admin" && perms[hit[1]]);
}

export function visibleModules(role: "admin" | "user", perms: Record<Permission, boolean>) {
  const ok = (m: ModuleKey) => {
    const need = MODULE_ACCESS[m];
    return !need || role === "admin" || (need !== "admin" && perms[need]);
  };
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter(ok) })).filter((g) => g.items.length);
}
