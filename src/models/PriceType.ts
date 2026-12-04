import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Type de tarif (TypeTarifs de Gesfots) : grille de prix attribuée à un client. */
const priceTypeSchema = new Schema({ name: { type: String, required: true, trim: true, unique: true } }, { timestamps: true });

export type PriceTypeDoc = InferSchemaType<typeof priceTypeSchema>;
export const PriceType: Model<PriceTypeDoc> = models.PriceType ?? model<PriceTypeDoc>("PriceType", priceTypeSchema);
