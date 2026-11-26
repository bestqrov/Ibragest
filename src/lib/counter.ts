import "server-only";
import type { ClientSession } from "mongoose";
import { Counter } from "@/models/Counter";

export async function nextNumber(name: string, prefix: string, session?: ClientSession, pad = 6) {
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after", session });
  return `${prefix}${String(c!.seq).padStart(pad, "0")}`;
}
