import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

export const MOVEMENT_TYPES = ["sale", "purchase", "entry", "exit"] as const;

const movementSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    quantity: { type: Number, required: true }, // négatif = sortie
    balanceAfter: { type: Number },
    reason: { type: String, default: "" },
    note: { type: String, default: "" },
    saleId: { type: Types.ObjectId, ref: "Sale" },
    purchaseId: { type: Types.ObjectId, ref: "Purchase" },
    docNumber: { type: String, default: "" },
    date: { type: Date, default: () => new Date() },
    createdBy: { type: Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
movementSchema.index({ productId: 1, date: -1 });
movementSchema.index({ type: 1, date: -1 });

export type StockMovementDoc = InferSchemaType<typeof movementSchema>;
export const StockMovement: Model<StockMovementDoc> =
  models.StockMovement ?? model<StockMovementDoc>("StockMovement", movementSchema, "stockMovements");
