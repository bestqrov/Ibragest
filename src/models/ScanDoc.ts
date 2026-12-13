import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

/** Document fournisseur scanné : en attente tant que l'administrateur n'a pas confirmé (aucun effet sur le stock). */
const lineSchema = new Schema(
  {
    ref: { type: String, default: "" }, text: { type: String, default: "" }, // tels que lus sur le document
    qty: { type: String, default: "" }, price: { type: String, default: "" }, // price : prix unitaire net de remise
    pack: { type: String, default: "1" }, // nombre d'unités par paquet : la quantité est multipliée, le prix divisé
    sell: { type: String, default: "" },
    ok: { type: Boolean, default: false }, // quantité × prix = total imprimé
    productId: { type: Types.ObjectId, ref: "Product", default: null },
    state: { type: String, enum: ["ok", "check", "new"], default: "new" },
  },
  { _id: false },
);

const scanDocSchema = new Schema(
  {
    status: { type: String, enum: ["pending", "confirmed"], default: "pending" },
    supplierId: { type: Types.ObjectId, ref: "Party", default: null },
    invoice: { type: String, default: "" },
    date: { type: String, default: "" }, // AAAA-MM-JJ
    vatRate: { type: Number, default: 0 },
    priceMode: { type: String, enum: ["ht", "ttc"], default: "ht" },
    docHT: { type: Number, default: null }, docTTC: { type: Number, default: null }, // centimes, imprimés sur le document
    headText: { type: String, default: "" },
    lines: { type: [lineSchema], default: [] },
    pages: { type: Number, default: 0 },
    engine: { type: String, enum: ["free", "ai"], default: "free" },
    aiCost: { type: Number, default: 0 }, // centimes de DH, cumul des lectures par l'IA
    purchaseId: { type: Types.ObjectId, ref: "Purchase", default: null },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);
scanDocSchema.index({ status: 1, createdAt: -1 });
scanDocSchema.index({ purchaseId: 1 });

/** Photos, à part : la collection n'entre pas dans les sauvegardes (trop lourde). */
const scanImageSchema = new Schema({ scanId: { type: Types.ObjectId, ref: "ScanDoc", required: true }, n: { type: Number, required: true }, data: { type: Buffer, required: true } });
scanImageSchema.index({ scanId: 1, n: 1 }, { unique: true });

/** Mémoire par fournisseur : sa référence ou sa désignation → notre article. */
const scanAliasSchema = new Schema({
  supplierId: { type: Types.ObjectId, ref: "Party", required: true }, key: { type: String, required: true },
  productId: { type: Types.ObjectId, ref: "Product", required: true }, pack: { type: String, default: "1" },
});
scanAliasSchema.index({ supplierId: 1, key: 1 }, { unique: true });

export type ScanDocType = InferSchemaType<typeof scanDocSchema>;
export const ScanDoc: Model<ScanDocType> = models.ScanDoc ?? model<ScanDocType>("ScanDoc", scanDocSchema, "scan_docs");
export const ScanImage: Model<InferSchemaType<typeof scanImageSchema>> = models.ScanImage ?? model<InferSchemaType<typeof scanImageSchema>>("ScanImage", scanImageSchema, "scan_images");
export const ScanAlias: Model<InferSchemaType<typeof scanAliasSchema>> = models.ScanAlias ?? model<InferSchemaType<typeof scanAliasSchema>>("ScanAlias", scanAliasSchema, "scan_aliases");
