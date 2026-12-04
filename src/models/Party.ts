import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Clients et fournisseurs. Le solde est calculé à partir des documents et des versements.
const partySchema = new Schema(
  {
    kind: { type: String, enum: ["client", "supplier"], required: true },
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    activity: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    taxIds: { type: String, trim: true, default: "" },
    rc: { type: String, trim: true, default: "" },
    ice: { type: String, trim: true, default: "" },
    fiscalId: { type: String, trim: true, default: "" }, // IF / AI
    nis: { type: String, trim: true, default: "" },
    rib: { type: String, trim: true, default: "" },
    termDays: { type: Number, default: 30, min: 0 }, // délai de paiement pour les échéances
    creditLimit: { type: Number, default: 0, min: 0 }, // centimes, 0 = sans limite
    notes: { type: String, trim: true, default: "" },
    openingBalance: { type: Number, default: 0 }, // centimes, positif = il nous doit (client) / nous lui devons (fournisseur)
    balance: { type: Number, default: 0 }, // centimes, mis à jour à chaque opération
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
partySchema.index({ kind: 1, code: 1 }, { unique: true });
partySchema.index({ kind: 1, name: 1 });

export type PartyDoc = InferSchemaType<typeof partySchema>;
export const Party: Model<PartyDoc> = models.Party ?? model<PartyDoc>("Party", partySchema, "parties");
