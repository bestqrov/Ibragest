import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    fullName: { type: String, trim: true, default: "" },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin", "user"], default: "user" },
    active: { type: Boolean, default: true },
    permissions: {
      editPrice: { type: Boolean, default: false },
      viewPurchasePrices: { type: Boolean, default: false },
      manageProducts: { type: Boolean, default: false },
      manageStock: { type: Boolean, default: false },
      managePurchases: { type: Boolean, default: false },
      manageExpenses: { type: Boolean, default: false },
      viewStatistics: { type: Boolean, default: false },
      // Sans valeur par défaut : un compte ancien garde ses accès (voir resolvePermissions).
      accessCaisse: { type: Boolean }, giveDiscount: { type: Boolean }, makeReturn: { type: Boolean },
      viewSales: { type: Boolean }, cancelSales: { type: Boolean }, manageClients: { type: Boolean },
      viewProducts: { type: Boolean }, viewStock: { type: Boolean }, viewJournal: { type: Boolean },
    },
  },
  { timestamps: true },
);

export { PERMISSIONS, type Permission } from "@/lib/permissions";
export type UserDoc = InferSchemaType<typeof userSchema>;
export const User: Model<UserDoc> = models.User ?? model<UserDoc>("User", userSchema);
