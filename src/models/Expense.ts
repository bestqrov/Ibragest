import { Schema, Types, model, models, type InferSchemaType, type Model } from "mongoose";

const expenseSchema = new Schema(
  {
    date: { type: Date, required: true },
    category: { type: String, required: true, trim: true },
    label: { type: String, trim: true, default: "" },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["cash", "check", "transfer", "card", "other"], default: "cash" },
    payRef: { type: String, trim: true, default: "" },
    payBank: { type: String, trim: true, default: "" },
    payDue: { type: Date, default: null },
    payLast4: { type: String, trim: true, default: "" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
expenseSchema.index({ date: -1 });
expenseSchema.index({ category: 1 });

export type ExpenseDoc = InferSchemaType<typeof expenseSchema>;
export const Expense: Model<ExpenseDoc> = models.Expense ?? model<ExpenseDoc>("Expense", expenseSchema);
