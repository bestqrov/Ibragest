import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Montants stockés en centimes (entiers) pour éviter les erreurs d'arrondi.
const componentSchema = new Schema(
  { productId: { type: Types.ObjectId, ref: "Product", required: true }, quantity: { type: Number, required: true, min: 0 } },
  { _id: false },
);

const tariffSchema = new Schema(
  { priceTypeId: { type: Types.ObjectId, ref: "PriceType", required: true }, price: { type: Number, required: true, min: 0 } },
  { _id: false },
);

const productSchema = new Schema(
  {
    reference: { type: String, required: true, trim: true, unique: true },
    name: { type: String, required: true, trim: true },
    familyId: { type: Types.ObjectId, ref: "Family", default: null },
    purchasePrice: { type: Number, default: 0, min: 0 },
    sellingPrice: { type: Number, default: 0, min: 0 },
    stockManagementEnabled: { type: Boolean, default: true },
    quantity: { type: Number, default: 0 },
    alertQuantity: { type: Number, default: 0, min: 0 },
    isFavorite: { type: Boolean, default: false },
    soldByWeight: { type: Boolean, default: false },
    location: { type: String, trim: true, default: "" },
    supplierId: { type: Types.ObjectId, ref: "Party", default: null },
    tariffPrices: { type: [tariffSchema], default: [] },
    unit: { type: String, trim: true, default: "" },
    vatRate: { type: Number, default: 0, min: 0, max: 100 },
    packPrice: { type: Number, default: 0, min: 0 },
    cartonQuantity: { type: Number, default: 0, min: 0 },
    signalDays: { type: Number, default: 0, min: 0 },
    image: { type: String, default: "" },
    barcodes: { type: [String], default: [] },
    packBarcode: { type: String, trim: true, default: "" },
    packQuantity: { type: Number, default: 1, min: 1 },
    components: { type: [componentSchema], default: [] },
  },
  { timestamps: true },
);

productSchema.index({ name: 1 });
productSchema.index({ barcodes: 1 });
productSchema.index({ packBarcode: 1 });
productSchema.index({ isFavorite: 1 });

export type ProductDoc = InferSchemaType<typeof productSchema>;
export const Product: Model<ProductDoc> = models.Product ?? model<ProductDoc>("Product", productSchema);
