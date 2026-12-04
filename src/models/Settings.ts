import type { FontKey, Printer } from "@/lib/fonts";
import { Schema, model, models, type Model } from "mongoose";

export type SettingsData = {
  companyName: string; activity: string; address: string; phone: string; taxIds: string; ticketFooter: string;
  allowNegativeStock: boolean; autoPrintTicket: boolean; ticketWidth: "58" | "80"; tablePaper: "A4" | "ticket";
  stockReasons: string[]; vatRate: number; invoiceFooter: string;
  fontFamily: FontKey; fontSize: number;
  logo: string; logoOnTicket: boolean; logoOnInvoice: boolean; printers: Printer[]; prayerCity: string;
  /** Fidélité : chaque tranche de « Solde » achetée donne « Bonus » (centimes ; 0 = désactivé). */
  loyaltyThreshold: number; loyaltyBonus: number;
  autoBackup: boolean;
  email: string; rc: string; ice: string; ai: string; nis: string; rib: string;
  /** Champ de recherche par défaut de la caisse. */
  defaultSearch: "barcode" | "name";
};

export const DEFAULT_SETTINGS: SettingsData = {
  companyName: "", activity: "", address: "", phone: "", taxIds: "", ticketFooter: "Merci pour votre visite",
  allowNegativeStock: true, autoPrintTicket: true, ticketWidth: "80", tablePaper: "A4",
  vatRate: 0, invoiceFooter: "", fontFamily: "inter", fontSize: 100,
  logo: "", logoOnTicket: true, logoOnInvoice: true, printers: [], prayerCity: "casablanca", loyaltyThreshold: 0, loyaltyBonus: 0, autoBackup: true, email: "", rc: "", ice: "", ai: "", nis: "", rib: "", defaultSearch: "barcode",
  stockReasons: ["Inventaire", "Casse", "Perte", "Usage interne", "Retour client", "Retour fournisseur", "Don"],
};

const settingsSchema = new Schema(
  {
    _id: { type: String, default: "app" },
    companyName: String, activity: String, address: String, phone: String, taxIds: String, ticketFooter: String,
    allowNegativeStock: Boolean, autoPrintTicket: Boolean, ticketWidth: { type: String, enum: ["58", "80"] }, tablePaper: { type: String, enum: ["A4", "ticket"] },
    stockReasons: [String], vatRate: Number, invoiceFooter: String, fontFamily: String, fontSize: Number,
    logo: String, logoOnTicket: Boolean, logoOnInvoice: Boolean,
    prayerCity: String, loyaltyThreshold: Number, loyaltyBonus: Number, autoBackup: Boolean, email: String, rc: String, ice: String, ai: String, nis: String, rib: String, defaultSearch: String,
    printers: [{ _id: false, name: String, role: String, paper: String, copies: Number }],
  },
  { timestamps: true },
);

export const Settings: Model<Partial<SettingsData> & { _id: string }> = models.Settings ?? model("Settings", settingsSchema, "settings");
