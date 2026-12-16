// Types partagés entre le serveur (/api/offline/*) et la caisse hors ligne (navigateur).
import type { CartLineInput, PosProduct } from "./sales";
import type { SettingsData } from "@/models/Settings";

/** Article tel que gardé dans le navigateur : de quoi chercher par code-barres, nom, famille, favoris. */
export type SnapProduct = PosProduct & { barcodes: string[]; packBarcode: string; fav: boolean; family: string };
export type SnapClient = { id: string; name: string; code: string; balance: number; creditLimit: number; priceTypeId: string | null };

/** Copie des données de la caisse, prise à la dernière connexion. */
export type Snapshot = {
  at: string;
  products: SnapProduct[];
  clients: SnapClient[];
  settings: SettingsData;
  /** Papier et nombre de copies de l'imprimante ticket (Paramètres). */
  paper: string;
  copies: number;
};

/** Vente envoyée au serveur au retour d'internet. */
export type OfflineSaleBody = {
  key: string;
  no: string;
  at: string;
  lines: CartLineInput[];
  versement: number;
  clientId: string | null;
  mode: "sale" | "return";
};
