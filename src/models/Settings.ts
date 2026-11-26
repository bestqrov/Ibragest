import { Schema, model, models, type Model } from "mongoose";

export type SettingsData = {
  companyName: string; activity: string; address: string; phone: string; taxIds: string; ticketFooter: string;
  allowNegativeStock: boolean; autoPrintTicket: boolean; ticketWidth: "58" | "80";
  stockReasons: string[];
};

export const DEFAULT_SETTINGS: SettingsData = {
  companyName: "", activity: "", address: "", phone: "", taxIds: "", ticketFooter: "Merci pour votre visite",
  allowNegativeStock: true, autoPrintTicket: true, ticketWidth: "80",
  stockReasons: ["Inventaire", "Casse", "Perte", "Usage interne", "Retour client", "Retour fournisseur", "Don"],
};

const settingsSchema = new Schema(
  {
    _id: { type: String, default: "app" },
    companyName: String, activity: String, address: String, phone: String, taxIds: String, ticketFooter: String,
    allowNegativeStock: Boolean, autoPrintTicket: Boolean, ticketWidth: { type: String, enum: ["58", "80"] },
    stockReasons: [String],
  },
  { timestamps: true },
);

export const Settings: Model<Partial<SettingsData> & { _id: string }> = models.Settings ?? model("Settings", settingsSchema, "settings");
