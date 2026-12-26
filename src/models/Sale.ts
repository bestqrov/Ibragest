import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Nom, référence, prix et coût sont copiés au moment de la vente : modifier la fiche produit ne change pas l'historique.
const itemSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", default: null }, // null = produit additionnel (hors catalogue et hors stock)
    reference: { type: String, default: "" },
    name: { type: String, required: true },
    quantity: { type: Number, required: true }, // négatif pour un retour (vente « Retour », ou ligne reprise dans un bon de vente)
    // Ligne de retour : bon état = remise en stock ; abîmé = créditée au client, jamais remise en stock (unitCost = 0 : la marchandise est perdue).
    // "" = ligne vendue, ou retour d'avant ce choix (remis en stock).
    condition: { type: String, enum: ["", "good", "damaged"], default: "" },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0 }, // remise en centimes sur la ligne
    unitCost: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false },
);

const saleSchema = new Schema(
  {
    status: { type: String, enum: ["held", "completed", "cancelled"], required: true },
    kind: { type: String, enum: ["sale", "return"], default: "sale" },
    saleNumber: { type: String },
    date: { type: Date, default: () => new Date() },
    items: { type: [itemSchema], default: [] },
    total: { type: Number, required: true },
    clientId: { type: Types.ObjectId, ref: "Party", default: null },
    clientName: { type: String, default: "" },
    payment: {
      versement: { type: Number, default: 0 },
      paid: { type: Number, default: 0 },
      rendu: { type: Number, default: 0 },
      reste: { type: Number, default: 0 },
      method: { type: String, enum: ["cash", "check", "transfer", "card", "other"], default: "cash" },
    },
    note: { type: String, default: "" },
    invoiceNumber: { type: String },
    invoiceId: { type: Types.ObjectId, ref: "Invoice", default: null }, // facture groupée qui contient ce bon
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
    cancelledAt: Date,
    cancelledBy: { type: Types.ObjectId, ref: "User" },
    idempotencyKey: { type: String },
  },
  { timestamps: true },
);

saleSchema.index({ saleNumber: 1 }, { unique: true, partialFilterExpression: { saleNumber: { $exists: true } } });
saleSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $exists: true } } });
saleSchema.index({ status: 1, date: -1 });
saleSchema.index({ clientId: 1, date: -1 });

export type SaleDoc = InferSchemaType<typeof saleSchema>;
export const Sale: Model<SaleDoc> = models.Sale ?? model<SaleDoc>("Sale", saleSchema);
