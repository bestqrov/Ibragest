import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

const itemSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    reference: String, name: String,
    quantity: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false },
);

const purchaseSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    supplierId: { type: Types.ObjectId, ref: "Party", default: null },
    supplierName: { type: String, default: "" },
    supplierInvoice: { type: String, trim: true, default: "" },
    date: { type: Date, default: () => new Date() },
    items: { type: [itemSchema], default: [] },
    totalHT: { type: Number, default: null },
    vatRate: { type: Number, default: 0 },
    vatAmount: { type: Number, default: 0 },
    stamp: { type: Number, default: 0 },
    payMethod: { type: String, default: "cash" },
    profit: { type: Number, default: null }, // bénéfice attendu : (prix de vente − prix d'achat) × qté
    isReturn: { type: Boolean, default: false }, // retour fournisseur : stock et solde inversés
    total: { type: Number, required: true },
    paid: { type: Number, default: 0 },
    remaining: { type: Number, default: 0 },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Types.ObjectId, ref: "User", default: null },
    idempotencyKey: String,
  },
  { timestamps: true },
);
purchaseSchema.index({ date: -1 });
purchaseSchema.index({ supplierId: 1, date: -1 });
purchaseSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $exists: true } } });

export type PurchaseDoc = InferSchemaType<typeof purchaseSchema>;
export const Purchase: Model<PurchaseDoc> = models.Purchase ?? model<PurchaseDoc>("Purchase", purchaseSchema);
