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
  achats: "managePurchases", fournisseurs: "managePurchases", depenses: "manageExpenses",
  "entree-stock": "manageStock", "sortie-stock": "manageStock", journal: "viewStatistics", statistiques: "viewStatistics",
  utilisateurs: "admin", parametres: "admin",
};

export function visibleModules(role: "admin" | "user", perms: Record<Permission, boolean>) {
  const ok = (m: ModuleKey) => {
    const need = MODULE_ACCESS[m];
    return !need || role === "admin" || (need !== "admin" && perms[need]);
  };
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter(ok) })).filter((g) => g.items.length);
}
