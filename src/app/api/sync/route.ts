import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** État de l'agent de synchronisation local → Atlas (mode hors ligne, SYNC_ENABLED=1). */
export async function GET() {
  if (process.env.SYNC_ENABLED !== "1") return NextResponse.json({ enabled: false });
  await requireSession();
  await connectDB();
  const s = await mongoose.connection.db!.collection<{ _id: string; online?: boolean; pending?: number; lastSyncAt?: Date; lastError?: string | null; heartbeat?: Date }>("_sync_state").findOne({ _id: "agent" });
  const pending = await mongoose.connection.db!.collection("_sync_outbox").countDocuments();
  const alive = Boolean(s?.heartbeat && Date.now() - new Date(s.heartbeat).getTime() < 60_000);
  return NextResponse.json({ enabled: true, alive, online: alive && Boolean(s?.online), pending, lastSyncAt: s?.lastSyncAt ?? null, lastError: s?.lastError ?? null });
}

/** « Synchroniser maintenant » : demande à l'agent un envoi immédiat. */
export async function POST() {
  if (process.env.SYNC_ENABLED !== "1") return NextResponse.json({ enabled: false });
  await requireSession();
  await connectDB();
  await mongoose.connection.db!.collection<{ _id: string; at: Date }>("_sync_state").updateOne({ _id: "request" }, { $set: { at: new Date() } }, { upsert: true });
  return NextResponse.json({ ok: true });
}
