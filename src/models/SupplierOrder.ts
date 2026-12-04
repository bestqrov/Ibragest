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

/** Commande fournisseur : aucun mouvement de stock ; devient un bon de réception à l'arrivée. */
const orderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    supplierId: { type: Types.ObjectId, ref: "Party", required: true },
    supplierName: { type: String, default: "" },
    date: { type: Date, default: () => new Date() },
    items: { type: [itemSchema], default: [] },
    totalHT: { type: Number, required: true },
    vatRate: { type: Number, default: 0 },
    vatAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    note: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["open", "received", "cancelled"], default: "open" },
    purchaseId: { type: Types.ObjectId, ref: "Purchase", default: null },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    idempotencyKey: String,
  },
  { timestamps: true },
);
orderSchema.index({ date: -1 });
orderSchema.index({ status: 1, date: -1 });
orderSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $exists: true } } });

export type SupplierOrderDoc = InferSchemaType<typeof orderSchema>;
export const SupplierOrder: Model<SupplierOrderDoc> = models.SupplierOrder ?? model<SupplierOrderDoc>("SupplierOrder", orderSchema);
