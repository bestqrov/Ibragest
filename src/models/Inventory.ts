import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

// Inventaire : comptage physique. Le stock n'est corrigé qu'à la validation (écart = compté − stock du moment).
const lineSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    reference: { type: String, default: "" },
    name: { type: String, required: true },
    systemQty: { type: Number, default: 0 },
    countedQty: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, default: 0 },
  },
  { _id: false },
);

const inventorySchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    date: { type: Date, default: () => new Date() },
    status: { type: String, enum: ["draft", "validated"], default: "draft" },
    note: { type: String, trim: true, default: "" },
    lines: { type: [lineSchema], default: [] },
    validatedAt: Date,
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);
inventorySchema.index({ date: -1 });

export type InventoryDoc = InferSchemaType<typeof inventorySchema>;
export const Inventory: Model<InventoryDoc> = models.Inventory ?? model<InventoryDoc>("Inventory", inventorySchema);
