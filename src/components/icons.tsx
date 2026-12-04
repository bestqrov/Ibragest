import {
  BarChart3, Factory, Info, LayoutDashboard, Package, PackageMinus, PackagePlus, Receipt, Settings, ShoppingCart,
  BookOpen, Truck, UserCog, Users, Wallet, Warehouse, type LucideIcon,
} from "lucide-react";
import type { ModuleKey } from "@/i18n/dictionaries";

export const MODULE_ICONS: Record<ModuleKey | "home", LucideIcon> = {
  home: LayoutDashboard, caisse: ShoppingCart, ventes: Receipt, achats: Truck, depenses: Wallet, journal: BookOpen,
  articles: Package, stock: Warehouse, "entree-stock": PackagePlus, "sortie-stock": PackageMinus,
  clients: Users, fournisseurs: Factory, statistiques: BarChart3, utilisateurs: UserCog, parametres: Settings, "a-propos": Info,
};
