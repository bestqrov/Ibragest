import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkout } from "@/lib/sales";
import type { OfflineSaleBody } from "@/lib/offlineTypes";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

/**
 * Envoi d'une vente faite hors ligne. Rejouable sans risque : la clé de la vente (idempotencyKey)
 * empêche tout doublon si l'envoi est répété après une coupure.
 */
export async function POST(req: NextRequest) {
  // JSON obligatoire : un formulaire d'un autre site ne peut pas l'envoyer sans être bloqué par le navigateur.
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return NextResponse.json({ error: "invalidPayment" }, { status: 415 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  let b: OfflineSaleBody;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "invalidLine" }, { status: 400 }); }
  if (!b || typeof b !== "object" || !Array.isArray(b.lines) || typeof b.no !== "string" || !/^HL-[\w-]{1,40}$/.test(b.no)) {
    return NextResponse.json({ error: "invalidLine" }, { status: 400 });
  }
  // Date de la vente sur le PC ; si l'horloge du PC est manifestement fausse, on garde l'heure d'envoi.
  const at = new Date(String(b.at));
  const now = Date.now();
  const date = Number.isFinite(at.getTime()) && at.getTime() <= now + 10 * 60_000 && at.getTime() >= now - 60 * DAY ? at : new Date();
  try {
    const r = await checkout(user, {
      lines: b.lines.map((l) => ({
        productId: String(l?.productId ?? ""), quantity: Number(l?.quantity), unitPrice: Number(l?.unitPrice), discount: Number(l?.discount ?? 0),
        ...(typeof l?.name === "string" ? { name: l.name } : {}), ...(l?.unitCost !== undefined ? { unitCost: Number(l.unitCost) } : {}),
        ...(l?.ret ? { ret: l.ret } : {}),
      })),
      versement: Number(b.versement), method: "cash", clientId: b.clientId ? String(b.clientId) : null, heldId: null,
      key: String(b.key), mode: b.mode === "return" ? "return" : "sale", editId: null,
    }, { date, no: b.no });
    if ("error" in r) return NextResponse.json(r, { status: 422 });
    return NextResponse.json({ ok: true, id: r.id, saleNumber: r.saleNumber });
  } catch (e) {
    console.error("offlineSale", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
