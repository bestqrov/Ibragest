import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { Counter } from "@/models/Counter";
import { Family } from "@/models/Family";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";

export const PRODUCT_FIELDS = ["name", "reference", "family", "purchasePrice", "sellingPrice", "quantity", "alertQuantity", "packQuantity", "barcode", "packBarcode"] as const;
export const PARTY_FIELDS = ["name", "code", "activity", "phone", "address", "email", "taxIds", "balance"] as const;
export type ImportRow = Record<string, string | number | null | undefined>;
export type ImportResult = { created: number; updated: number; skipped: number; errors: { line: number; reason: string }[] };

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

/** "12,50" | 12.5 | "1 234,5 DH" -> centimes ; null si invalide ; undefined si vide. */
function cents(v: unknown): number | null | undefined {
  if (v === null || v === undefined || str(v) === "") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) : null;
  const s = str(v).replace(/\s|dh|mad|د\.م/gi, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}
function num(v: unknown): number | null | undefined {
  if (v === null || v === undefined || str(v) === "") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = str(v).replace(/\s/g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const lower = (s: string) => s.toLocaleLowerCase("fr");

async function reserveNumbers(counter: string, n: number) {
  const c = await Counter.findOneAndUpdate({ _id: counter }, { $inc: { seq: n } }, { upsert: true, returnDocument: "after" });
  const end = c!.seq;
  return Array.from({ length: n }, (_, i) => end - n + 1 + i);
}

export async function importProducts(rows: ImportRow[], opts: { firstLine: number; update: boolean; updateStock: boolean }): Promise<ImportResult> {
  await connectDB();
  const res: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const rowsOk = rows.slice(0, 1000);

  // Pré-chargement en 3 requêtes (rapide même pour des milliers d'articles).
  const codes = [...new Set(rowsOk.flatMap((r) => [str(r.barcode), str(r.packBarcode)]).filter(Boolean))];
  const refs = [...new Set(rowsOk.map((r) => str(r.reference)).filter(Boolean))];
  const names = [...new Set(rowsOk.map((r) => str(r.name)).filter(Boolean))];
  const existing = await Product.find(
    { $or: [{ barcodes: { $in: codes } }, { packBarcode: { $in: codes } }, { reference: { $in: refs } }, { name: { $in: names } }] },
    "reference name barcodes packBarcode",
  ).lean();
  const byCode = new Map<string, (typeof existing)[number]>();
  const byRef = new Map<string, (typeof existing)[number]>();
  const byName = new Map<string, (typeof existing)[number]>();
  for (const p of existing) {
    p.barcodes.forEach((b) => byCode.set(b, p));
    if (p.packBarcode) byCode.set(p.packBarcode, p);
    byRef.set(p.reference, p);
    byName.set(lower(p.name), p);
  }

  // Familles : créées une seule fois.
  const famNames = [...new Set(rowsOk.map((r) => str(r.family)).filter(Boolean))];
  const famIds = new Map<string, Types.ObjectId>();
  for (const f of famNames) {
    const d = await Family.findOneAndUpdate({ name: f }, { $setOnInsert: { name: f } }, { upsert: true, returnDocument: "after", collation: { locale: "fr", strength: 2 } });
    famIds.set(lower(f), d!._id);
  }

  const ops: Parameters<typeof Product.bulkWrite>[0] = [];
  const toCreate: Record<string, unknown>[] = [];
  const usedCodes = new Set<string>();

  rowsOk.forEach((r, i) => {
    const line = opts.firstLine + i;
    const name = str(r.name);
    if (!name) { res.skipped++; return; }
    const buy = cents(r.purchasePrice), sell = cents(r.sellingPrice);
    const qty = num(r.quantity), alert = num(r.alertQuantity), pack = num(r.packQuantity);
    if (buy === null || sell === null || qty === null || alert === null || pack === null) {
      res.errors.push({ line, reason: `${name} : nombre invalide` }); return;
    }
    const barcode = str(r.barcode), packBarcode = str(r.packBarcode), reference = str(r.reference);
    const match = (barcode && byCode.get(barcode)) || (packBarcode && byCode.get(packBarcode)) || (reference && byRef.get(reference)) || (!reference && !barcode && !packBarcode ? byName.get(lower(name)) : undefined);
    const fam = str(r.family) ? famIds.get(lower(str(r.family))) : undefined;

    if (match) {
      if (!opts.update) { res.skipped++; return; }
      const set: Record<string, unknown> = { name };
      if (buy !== undefined) set.purchasePrice = Math.max(0, buy);
      if (sell !== undefined) set.sellingPrice = Math.max(0, sell);
      if (alert !== undefined) set.alertQuantity = Math.max(0, alert);
      if (pack !== undefined && pack >= 1) set.packQuantity = Math.floor(pack);
      if (fam) set.familyId = fam;
      if (packBarcode && !byCode.has(packBarcode) && !usedCodes.has(packBarcode)) { set.packBarcode = packBarcode; usedCodes.add(packBarcode); }
      if (opts.updateStock && qty !== undefined) set.quantity = qty;
      const update: Record<string, unknown> = { $set: set };
      if (barcode && !byCode.has(barcode) && !usedCodes.has(barcode)) { update.$addToSet = { barcodes: barcode }; usedCodes.add(barcode); }
      ops.push({ updateOne: { filter: { _id: match._id }, update } });
      res.updated++;
      return;
    }
    const doc: Record<string, unknown> = {
      name, reference, familyId: fam ?? null,
      purchasePrice: Math.max(0, buy ?? 0), sellingPrice: Math.max(0, sell ?? 0),
      quantity: qty ?? 0, alertQuantity: Math.max(0, alert ?? 0), packQuantity: pack && pack >= 1 ? Math.floor(pack) : 1,
      barcodes: barcode && !usedCodes.has(barcode) ? [barcode] : [], packBarcode: packBarcode && !usedCodes.has(packBarcode) ? packBarcode : "",
      stockManagementEnabled: true,
    };
    if (barcode) usedCodes.add(barcode);
    if (packBarcode) usedCodes.add(packBarcode);
    // Évite les doublons à l'intérieur du même fichier.
    byName.set(lower(name), { _id: new Types.ObjectId(), reference, name, barcodes: [], packBarcode: "" } as unknown as (typeof existing)[number]);
    toCreate.push(doc);
    res.created++;
  });

  // Références automatiques P-00001… pour les nouveaux articles sans référence.
  const missing = toCreate.filter((d) => !d.reference);
  if (missing.length) {
    const last = await Product.find({ reference: /^P-\d+$/ }, "reference").sort({ reference: -1 }).limit(1).lean();
    let n = last.length ? Number(last[0].reference.slice(2)) : 0;
    for (const d of missing) d.reference = `P-${String(++n).padStart(5, "0")}`;
  }
  // Référence fournie mais déjà prise : on en génère une.
  const taken = new Set((await Product.find({ reference: { $in: toCreate.map((d) => d.reference as string) } }, "reference").lean()).map((p) => p.reference));
  if (taken.size) {
    const last = await Product.find({ reference: /^P-\d+$/ }, "reference").sort({ reference: -1 }).limit(1).lean();
    let n = last.length ? Number(last[0].reference.slice(2)) + missing.length : missing.length;
    for (const d of toCreate) if (taken.has(d.reference as string)) d.reference = `P-${String(++n).padStart(5, "0")}`;
  }

  if (ops.length) await Product.bulkWrite(ops, { ordered: false });
  if (toCreate.length) await Product.insertMany(toCreate, { ordered: false });
  return res;
}

export async function importParties(kind: "client" | "supplier", rows: ImportRow[], opts: { firstLine: number; update: boolean }): Promise<ImportResult> {
  await connectDB();
  const res: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const rowsOk = rows.slice(0, 1000);
  const names = [...new Set(rowsOk.map((r) => str(r.name)).filter(Boolean))];
  const codes = [...new Set(rowsOk.map((r) => str(r.code)).filter(Boolean))];
  const existing = await Party.find({ kind, $or: [{ name: { $in: names } }, { code: { $in: codes } }] }, "name code openingBalance").lean();
  const byName = new Map(existing.map((p) => [lower(p.name), p]));
  const byCode = new Map(existing.map((p) => [p.code, p]));

  const ops: Parameters<typeof Party.bulkWrite>[0] = [];
  const toCreate: Record<string, unknown>[] = [];
  rowsOk.forEach((r, i) => {
    const line = opts.firstLine + i;
    const name = str(r.name);
    if (!name) { res.skipped++; return; }
    const bal = cents(r.balance);
    if (bal === null) { res.errors.push({ line, reason: `${name} : solde invalide` }); return; }
    const data = { activity: str(r.activity), phone: str(r.phone), address: str(r.address), email: str(r.email), taxIds: str(r.taxIds) };
    const match = (str(r.code) && byCode.get(str(r.code))) || byName.get(lower(name));
    if (match) {
      if (!opts.update) { res.skipped++; return; }
      const set: Record<string, unknown> = { name };
      for (const [k, v] of Object.entries(data)) if (v) set[k] = v;
      const update: Record<string, unknown> = { $set: set };
      if (bal !== undefined) { set.openingBalance = bal; update.$inc = { balance: bal - match.openingBalance }; }
      ops.push({ updateOne: { filter: { _id: match._id }, update } });
      res.updated++;
      return;
    }
    byName.set(lower(name), { _id: new Types.ObjectId(), name, code: "", openingBalance: 0 } as unknown as (typeof existing)[number]);
    toCreate.push({ kind, code: str(r.code), name, ...data, openingBalance: bal ?? 0, balance: bal ?? 0 });
    res.created++;
  });

  const noCode = toCreate.filter((d) => !d.code);
  if (noCode.length) {
    const nums = await reserveNumbers(`party-${kind}`, noCode.length);
    noCode.forEach((d, i) => (d.code = `${kind === "client" ? "C-" : "F-"}${String(nums[i]).padStart(5, "0")}`));
  }
  if (ops.length) await Party.bulkWrite(ops, { ordered: false });
  if (toCreate.length) {
    try { await Party.insertMany(toCreate, { ordered: false }); }
    catch (e) {
      const dup = (e as { writeErrors?: unknown[] }).writeErrors?.length ?? 0;
      res.created -= dup; res.skipped += dup;
    }
  }
  return res;
}
