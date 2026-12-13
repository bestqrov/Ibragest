import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import type { CurrentUser } from "./auth";
import { parseMoney } from "./money";
import { createPurchase, type PurchaseError } from "./purchases";
import { isVatRate } from "./purchaseCalc";
import { MAX_PAGES, scanLine, type ScanLineInput, type ScanLineState } from "./scanCalc";
import { nameTokens, scanKey, similarity, type ParsedScan } from "./scanParse";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { ScanAlias, ScanDoc, ScanImage } from "@/models/ScanDoc";

const LITE = "reference name purchasePrice sellingPrice quantity stockManagementEnabled barcodes";
type LeanP = { _id: Types.ObjectId; reference: string; name: string; purchasePrice: number; sellingPrice: number; quantity: number; stockManagementEnabled: boolean; barcodes?: string[] };
const lite = (d: LeanP) => ({
  productId: String(d._id), reference: d.reference, name: d.name, purchasePrice: d.purchasePrice, sellingPrice: d.sellingPrice,
  quantity: d.quantity, stockTracked: d.stockManagementEnabled, barcode: d.barcodes?.[0] ?? "",
});
const str = (v: unknown, n: number) => String(v ?? "").slice(0, n);
const numStr = (n: number) => String(Math.round(n * 10000) / 10000).replace(".", ",");
const cents = (n: number | null) => (n === null || !Number.isFinite(n) ? null : Math.round(n * 100));
const oid = (id: string | null | undefined) => (id && Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null);

/** Fournisseur reconnu par son ICE ou son nom dans l'en-tête du document. */
async function findSupplier(head: string) {
  const digits = head.replace(/[^\d]/g, ""), text = ` ${scanKey(head)} `;
  const all = await Party.find({ kind: "supplier", active: true }, "name ice").lean();
  const byIce = all.find((p) => { const i = (p.ice ?? "").replace(/\D/g, ""); return i.length >= 9 && digits.includes(i); });
  if (byIce) return byIce._id;
  const strip = (s: string) => scanKey(s).replace(/\b(ste|societe|sarl|sa|au|s a r l|ets|etablissements?)\b/g, " ").replace(/\s+/g, " ").trim();
  return all.map((p) => ({ id: p._id, k: strip(p.name) })).filter((p) => p.k.length >= 4 && text.includes(` ${p.k} `)).sort((a, b) => b.k.length - a.k.length)[0]?.id ?? null;
}

/**
 * Article correspondant à chaque ligne : mémoire du fournisseur, code-barres, même nom → « ok » ;
 * simple ressemblance → « check » (à confirmer) ; sinon « new ».
 */
async function matchLines(supplierId: Types.ObjectId | null, lines: { ref: string; text: string }[]) {
  const products = (await Product.find({}, "reference name barcodes packBarcode packQuantity").lean()).map((p) => ({
    id: String(p._id), ref: scanKey(p.reference), key: scanKey(p.name), tok: nameTokens(p.name), codes: p.barcodes ?? [], pack: p.packBarcode, packQty: p.packQuantity ?? 1,
  }));
  const ids = new Set(products.map((p) => p.id));
  const byCode = new Map(products.flatMap((p) => p.codes.filter(Boolean).map((c) => [c, p] as const)));
  const byPack = new Map(products.filter((p) => p.pack).map((p) => [p.pack, p]));
  const byName = new Map(products.map((p) => [p.key, p]));
  const aliases = new Map(supplierId ? (await ScanAlias.find({ supplierId }).lean()).map((a) => [a.key, a] as const) : []);
  return lines.map((l): { productId: string | null; state: ScanLineState; pack?: string } => {
    const name = scanKey(l.text), ref = scanKey(l.ref), tok = nameTokens(l.text);
    const al = (ref && aliases.get(`r:${ref}`)) || aliases.get(`n:${name}`);
    if (al && ids.has(String(al.productId))) return { productId: String(al.productId), state: "ok", pack: al.pack };
    const code = l.ref.replace(/\s/g, "");
    const exact = (code && byCode.get(code)) || byName.get(name);
    if (exact) return { productId: exact.id, state: "ok" };
    const pk = code && byPack.get(code);
    if (pk) return { productId: pk.id, state: "check", pack: String(pk.packQty) };
    let best = null, score = 0;
    for (const p of products) {
      const s = similarity(tok, p.tok) + (ref && p.ref === ref ? 0.25 : 0);
      if (s > score) { best = p; score = s; }
    }
    return best && score >= 0.5 ? { productId: best.id, state: "check" } : { productId: null, state: "new" };
  });
}

async function fromParsed(p: ParsedScan) {
  const lines = (Array.isArray(p.lines) ? p.lines : []).slice(0, 300).map((l) => {
    const qty = l.qty !== null && Number.isFinite(l.qty) ? l.qty : null;
    const net = l.price === null || !Number.isFinite(l.price) ? null : l.discount > 0 && l.discount < 100 ? l.price * (1 - l.discount / 100) : l.price;
    return { ref: str(l.ref, 40), text: str(l.name, 200), qty: qty === null ? "" : numStr(qty), price: net === null ? "" : numStr(net), pack: "1", sell: "", ok: Boolean(l.ok) };
  });
  const headText = str(p.headText, 2000);
  const supplierId = await findSupplier(headText);
  const found = await matchLines(supplierId, lines);
  return {
    supplierId, headText, invoice: str(p.invoice, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : "", vatRate: isVatRate(p.vatRate) ? p.vatRate : 0,
    priceMode: p.priceMode === "ttc" ? "ttc" as const : "ht" as const, docHT: cents(p.totalHT), docTTC: cents(p.totalTTC),
    lines: lines.map((l, i) => ({ ...l, productId: oid(found[i].productId), state: found[i].state, pack: found[i].pack ?? "1" })),
  };
}

export async function createScan(user: CurrentUser, pages: string[], parsed: ParsedScan): Promise<{ id: string } | { error: "invalid" }> {
  if (!Array.isArray(pages) || !pages.length || pages.length > MAX_PAGES) return { error: "invalid" };
  const imgs = pages.map((b) => Buffer.from(String(b), "base64"));
  // Uniquement des JPEG produits par l'écran de capture
  if (imgs.some((b) => b.length < 100 || b.length > 1_500_000 || b[0] !== 0xff || b[1] !== 0xd8)) return { error: "invalid" };
  await connectDB();
  const d = await ScanDoc.create({ ...(await fromParsed(parsed)), pages: imgs.length, createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username });
  await ScanImage.insertMany(imgs.map((data, n) => ({ scanId: d._id, n, data })));
  return { id: String(d._id) };
}

export async function scanImage(id: string, n: number): Promise<Buffer | null> {
  if (!Types.ObjectId.isValid(id) || !Number.isInteger(n)) return null;
  await connectDB();
  const d = await ScanImage.findOne({ scanId: id, n });
  return d ? Buffer.from(d.data) : null;
}

export async function listPendingScans() {
  await connectDB();
  const docs = await ScanDoc.find({ status: "pending" }, "-headText").sort({ createdAt: -1 }).limit(100).populate<{ supplierId: { name: string } | null }>("supplierId", "name").lean();
  return docs.map((d) => ({
    id: String(d._id), supplier: d.supplierId?.name ?? "", invoice: d.invoice, at: d.createdAt.toISOString(), by: d.createdByName,
    lines: d.lines.length, todo: d.lines.filter((l) => l.state !== "ok").length, total: d.docTTC ?? d.docHT,
  }));
}
export async function countPendingScans() {
  await connectDB();
  return ScanDoc.countDocuments({ status: "pending" });
}
export async function scanOfPurchase(purchaseId: string) {
  await connectDB();
  const d = await ScanDoc.findOne({ purchaseId }, "pages").lean();
  return d ? { id: String(d._id), pages: d.pages } : null;
}

export async function getScan(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await ScanDoc.findById(id).lean();
  if (!d) return null;
  const prods = await Product.find({ _id: { $in: d.lines.map((l) => l.productId).filter(Boolean) } }, LITE).lean<LeanP[]>();
  const byId = new Map(prods.map((p) => [String(p._id), lite(p)]));
  return {
    id: String(d._id), status: d.status, supplierId: d.supplierId ? String(d.supplierId) : "", invoice: d.invoice, date: d.date, vatRate: d.vatRate, priceMode: d.priceMode,
    docHT: d.docHT ?? null, docTTC: d.docTTC ?? null, pages: d.pages, engine: d.engine, aiCost: d.aiCost, purchaseId: d.purchaseId ? String(d.purchaseId) : null, by: d.createdByName,
    lines: d.lines.map((l) => {
      const product = l.productId ? byId.get(String(l.productId)) ?? null : null;
      return { ref: l.ref, text: l.text, qty: l.qty, price: l.price, pack: l.pack, sell: l.sell, ok: l.ok, product, state: (product ? l.state : "new") as ScanLineState };
    }),
  };
}
export type ScanView = NonNullable<Awaited<ReturnType<typeof getScan>>>;

export type ScanDraft = { supplierId: string; invoice: string; date: string; vatRate: number; priceMode: "ht" | "ttc"; lines: ScanLineInput[] };
const cleanDraft = (d: ScanDraft) => ({
  supplierId: oid(d.supplierId), invoice: str(d.invoice, 40).trim(), date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : "", vatRate: isVatRate(d.vatRate) ? d.vatRate : 0,
  priceMode: d.priceMode === "ttc" ? "ttc" as const : "ht" as const,
  lines: (Array.isArray(d.lines) ? d.lines : []).slice(0, 300).map((l) => ({
    ref: str(l.ref, 40), text: str(l.text, 200), qty: str(l.qty, 20), price: str(l.price, 20), pack: str(l.pack, 10), sell: str(l.sell, 20), ok: Boolean(l.ok),
    productId: oid(l.productId), state: l.productId && (l.state === "ok" || l.state === "check") ? l.state : "new" as const,
  })),
});

export async function saveScan(id: string, draft: ScanDraft): Promise<boolean> {
  if (!Types.ObjectId.isValid(id)) return false;
  await connectDB();
  return (await ScanDoc.updateOne({ _id: id, status: "pending" }, { $set: cleanDraft(draft) })).matchedCount === 1;
}

export async function deleteScan(id: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(id)) return false;
  await connectDB();
  if ((await ScanDoc.deleteOne({ _id: id, status: "pending" })).deletedCount !== 1) return false;
  await ScanImage.deleteMany({ scanId: id });
  return true;
}

/** Le fournisseur a changé : sa mémoire s'applique aux lignes pas encore confirmées. */
export async function rematch(supplierId: string, lines: { ref: string; text: string }[]) {
  await connectDB();
  const found = await matchLines(oid(supplierId), lines.slice(0, 300).map((l) => ({ ref: str(l.ref, 40), text: str(l.text, 200) })));
  const prods = await Product.find({ _id: { $in: found.map((f) => oid(f.productId)).filter(Boolean) } }, LITE).lean<LeanP[]>();
  const byId = new Map(prods.map((p) => [String(p._id), lite(p)]));
  return found.map((f) => ({ state: f.state, pack: f.pack ?? "1", product: f.productId ? byId.get(f.productId) ?? null : null }));
}

/** Même numéro de facture déjà enregistré chez ce fournisseur ? */
export async function duplicateInvoice(supplierId: string, invoice: string): Promise<{ id: string; number: string } | null> {
  const s = oid(supplierId), n = invoice.trim();
  if (!s || !n) return null;
  await connectDB();
  const d = await Purchase.findOne({ supplierId: s, supplierInvoice: n, isReturn: { $ne: true } }, "number").lean();
  return d ? { id: String(d._id), number: d.number } : null;
}

/** Résultat d'une lecture par l'IA : remplace les lignes lues ; le coût est toujours comptabilisé. */
export async function applyAi(id: string, parsed: ParsedScan | null, cost: number) {
  await connectDB();
  await ScanDoc.updateOne({ _id: id }, { $inc: { aiCost: cost } });
  if (parsed) await ScanDoc.updateOne({ _id: id, status: "pending" }, { $set: { ...(await fromParsed(parsed)), engine: "ai" } });
}

/** Confirmation par l'administrateur : c'est ici, et seulement ici, que le stock, les prix et le solde changent. */
export async function confirmScan(user: CurrentUser, id: string, draft: ScanDraft, pay: { paid: number; method: string }): Promise<{ id: string; number: string } | { error: PurchaseError | "notFound" | "unmatched" }> {
  if (!Types.ObjectId.isValid(id)) return { error: "notFound" };
  await connectDB();
  const doc = await ScanDoc.findById(id, "status purchaseId").lean();
  if (!doc || doc.status !== "pending") return { error: "notFound" };
  const d = cleanDraft(draft);
  if (!d.lines.length) return { error: "empty" };
  const lines = [];
  for (const l of d.lines) {
    if (!l.productId || l.state !== "ok") return { error: "unmatched" };
    const c = scanLine(l, d.priceMode, d.vatRate), sell = l.sell.trim() ? parseMoney(l.sell) : null;
    if (!c || (l.sell.trim() && sell === null)) return { error: "invalidLine" };
    lines.push({ productId: String(l.productId), quantity: c.quantity, unitCost: c.unitCost, newSellingPrice: sell });
  }
  await ScanDoc.updateOne({ _id: id, status: "pending" }, { $set: d });
  // La clé liée au scan empêche un double achat en cas de double clic ou de coupure
  const r = await createPurchase(user, {
    supplierId: d.supplierId ? String(d.supplierId) : null, supplierInvoice: d.invoice, date: d.date, note: "", paid: pay.paid, lines, key: `scan-${id}`,
    vatRate: d.vatRate, stamp: 0, payMethod: pay.method,
  });
  if ("error" in r) return r;
  await ScanDoc.updateOne({ _id: id }, { $set: { status: "confirmed", purchaseId: new Types.ObjectId(r.id) } });
  if (d.supplierId) {
    const keys = new Map<string, { productId: Types.ObjectId; pack: string }>();
    for (const l of d.lines) for (const k of [l.ref && scanKey(l.ref) && `r:${scanKey(l.ref)}`, scanKey(l.text) && `n:${scanKey(l.text)}`]) if (k) keys.set(k, { productId: l.productId!, pack: l.pack || "1" });
    if (keys.size) await ScanAlias.bulkWrite([...keys].map(([key, v]) => ({ updateOne: { filter: { supplierId: d.supplierId!, key }, update: { $set: v }, upsert: true } }))).catch((e) => console.error("scanAlias", e instanceof Error ? e.message : e));
  }
  return r;
}
