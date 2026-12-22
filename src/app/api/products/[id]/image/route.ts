import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product } from "@/models/Product";

/** Photo d'un article (stockée en data URL) servie comme fichier, pour la caisse. ?v= change à chaque modification → cache long. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new NextResponse("Forbidden", { status: 403 });
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return new NextResponse("Not found", { status: 404 });
  await connectDB();
  const p = await Product.findById(id, "image").lean<{ image?: string }>();
  const m = p?.image?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(Buffer.from(m[2], "base64")), {
    headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
