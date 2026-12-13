import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Clés de services externes, chiffrées. Jamais envoyées au navigateur, absentes des sauvegardes. */
const secretSchema = new Schema({ _id: { type: String, required: true }, enc: { type: String, required: true }, last4: { type: String, default: "" }, status: { type: String, default: "ok" } }, { timestamps: true });
export const Secret: Model<InferSchemaType<typeof secretSchema>> = models.Secret ?? model<InferSchemaType<typeof secretSchema>>("Secret", secretSchema, "app_secrets");
