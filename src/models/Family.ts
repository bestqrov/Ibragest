import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const familySchema = new Schema(
  { name: { type: String, required: true, trim: true, unique: true, collation: { locale: "fr", strength: 2 } } },
  { timestamps: true },
);

export type FamilyDoc = InferSchemaType<typeof familySchema>;
export const Family: Model<FamilyDoc> = models.Family ?? model<FamilyDoc>("Family", familySchema, "productFamilies");
