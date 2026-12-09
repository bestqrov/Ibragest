import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Devis et commandes client : ne touchent ni au stock ni au solde tant qu'ils ne sont pas livrés (convertis en vente).
const itemSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    reference: { type: String, default: "" },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false },
);

const quoteSchema = new Schema(
  {
    kind: { type: String, enum: ["devis", "commande"], required: true },
    number: { type: String, required: true, unique: true },
    status: { type: String, enum: ["open", "ordered", "delivered", "cancelled"], default: "open" },
    date: { type: Date, default: () => new Date() },
    validUntil: { type: Date, default: null },
    clientId: { type: Types.ObjectId, ref: "Party", default: null },
    clientName: { type: String, default: "" },
    // Client libre (non enregistré) : coordonnées saisies sur le devis
    clientIce: { type: String, default: "" },
    clientAddress: { type: String, default: "" },
    clientPhone: { type: String, default: "" },
    items: { type: [itemSchema], default: [] },
    total: { type: Number, required: true },
    note: { type: String, trim: true, default: "" },
    sourceId: { type: Types.ObjectId, ref: "Quote", default: null }, // devis d'origine d'une commande
    orderId: { type: Types.ObjectId, ref: "Quote", default: null },
    saleId: { type: Types.ObjectId, ref: "Sale", default: null },
    saleNumber: { type: String, default: "" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);
quoteSchema.index({ kind: 1, date: -1 });
quoteSchema.index({ clientId: 1, date: -1 });

export type QuoteDoc = InferSchemaType<typeof quoteSchema>;
export const Quote: Model<QuoteDoc> = models.Quote ?? model<QuoteDoc>("Quote", quoteSchema);
