import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Versement d'un client (encaissement) ou à un fournisseur (décaissement), hors moment de la vente/achat.
const paymentSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    partyId: { type: Types.ObjectId, ref: "Party", required: true },
    kind: { type: String, enum: ["client", "supplier"], required: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["cash", "check", "transfer", "card", "other", "loyalty"], default: "cash" },
    reference: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    date: { type: Date, default: () => new Date() },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
paymentSchema.index({ partyId: 1, date: -1 });

export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export const Payment: Model<PaymentDoc> = models.Payment ?? model<PaymentDoc>("Payment", paymentSchema);
