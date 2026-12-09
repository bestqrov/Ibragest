import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Facture client regroupant un ou plusieurs bons (ventes) et, éventuellement, des lignes ajoutées à la main.
const lineSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", default: null },
    reference: { type: String, default: "" },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
    saleNumber: { type: String, default: "" }, // bon d'origine ("" = ligne ajoutée sur la facture)
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    date: { type: Date, required: true },
    clientId: { type: Types.ObjectId, ref: "Party", default: null }, // null = client libre (non enregistré)
    clientName: { type: String, default: "" },
    clientIce: { type: String, default: "" },
    clientAddress: { type: String, default: "" },
    clientPhone: { type: String, default: "" },
    saleIds: { type: [Types.ObjectId], ref: "Sale", default: [] },
    saleNumbers: { type: [String], default: [] },
    items: { type: [lineSchema], default: [] },
    total: { type: Number, required: true },
    note: { type: String, default: "" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);
invoiceSchema.index({ clientId: 1, date: -1 });

export type InvoiceDoc = InferSchemaType<typeof invoiceSchema>;
export const Invoice: Model<InvoiceDoc> = models.Invoice ?? model<InvoiceDoc>("Invoice", invoiceSchema);
