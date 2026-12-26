import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Clés de services externes, chiffrées. Jamais envoyées au navigateur, absentes des sauvegardes. */
const secretSchema = new Schema({
  _id: { type: String, required: true }, // service : anthropic, openai, gemini, custom
  enc: { type: String, required: true }, last4: { type: String, default: "" }, status: { type: String, default: "ok" },
  model: String, baseUrl: String,
  activeAt: Date, // date = activée (la plus récente gagne) ; null = arrêtée ; absent = clé d'avant le choix du service
}, { timestamps: true });
export const Secret: Model<InferSchemaType<typeof secretSchema>> = models.Secret ?? model<InferSchemaType<typeof secretSchema>>("Secret", secretSchema, "app_secrets");
