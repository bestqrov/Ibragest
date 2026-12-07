// Vide la base (sauf l'admin) puis importe les CSV de gesfots_export.py.
// Usage : set -a; source .env.local; set +a; node tools/gesfots_restore.mjs <dossier_csv>
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { MongoClient, ObjectId } = require("mongodb");
const [, , EXP] = process.argv;
const csv = (f) => {
  const [h, ...rows] = fs.readFileSync(`${EXP}/${f}`, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean).map((l) => l.split(";"));
  return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? "").trim()])));
};
const c = (s) => Math.round(parseFloat((s || "0").replace(",", ".")) * 100) || 0;
const num = (s) => parseFloat((s || "0").replace(",", ".")) || 0;

const client = await MongoClient.connect(process.env.MONGODB_URI);
const db = client.db(process.env.MONGODB_DB);
const admin = await db.collection("users").findOne({ role: "admin" }, { sort: { createdAt: 1 } });
if (!admin) throw new Error("no admin");

// wipe everything except the admin user
for (const { name } of await db.listCollections().toArray()) {
  if (name.startsWith("system.")) continue;
  if (name === "users") await db.collection(name).deleteMany({ _id: { $ne: admin._id } });
  else await db.collection(name).deleteMany({});
}

const now = new Date();
// products
const used = new Set(); let p = 0;
const byRef = new Map(), byCode = new Map();
const products = csv("produits.csv").map((r) => {
  let ref = r["Référence"];
  if (!ref || used.has(ref)) { do ref = `P-${String(++p).padStart(5, "0")}`; while (used.has(ref)); }
  used.add(ref);
  const d = { _id: new ObjectId(), reference: ref, name: r["Désignation"], familyId: null, purchasePrice: Math.max(0, c(r["Prix d'achat"])),
    sellingPrice: Math.max(0, c(r["Prix de vente"])), stockManagementEnabled: true, quantity: num(r["Quantité"]), alertQuantity: 0, isFavorite: false,
    location: "", barcodes: r["Code-barre"] ? [r["Code-barre"]] : [], packBarcode: "", packQuantity: 1, components: [], createdAt: now, updatedAt: now, __v: 0 };
  if (r["Référence"]) byRef.set(r["Référence"], d);
  if (r["Code-barre"] && !byCode.has(r["Code-barre"])) byCode.set(r["Code-barre"], d);
  return d;
});
let extra = 0;
for (const r of csv("codes_barres.csv")) {
  const d = byCode.get(r["Code principal"]) || byRef.get(r["Référence"]);
  if (d && r["Code-barre"] && !d.barcodes.includes(r["Code-barre"])) { d.barcodes.push(r["Code-barre"]); extra++; }
}
await db.collection("products").insertMany(products);

// clients
const clients = csv("clients.csv").map((r, i) => ({ kind: "client", code: `C-${String(i + 1).padStart(5, "0")}`, name: r["Nom"], activity: "", phone: r["Téléphone"],
  email: "", address: "", taxIds: "", notes: "", openingBalance: c(r["Solde"]), balance: c(r["Solde"]), active: true, createdAt: now, updatedAt: now, __v: 0 }));
if (clients.length) await db.collection("parties").insertMany(clients);
await db.collection("counters").insertMany([{ _id: "party-client", seq: clients.length, __v: 0 }, { _id: "party-supplier", seq: 0, __v: 0 }]);

// sales
const sales = new Map();
for (const r of csv("ventes.csv")) {
  let s = sales.get(r["N° vente"]);
  if (!s) {
    const date = new Date(`${r.Date}T${r.Heure || "00:00"}:00`);
    s = { status: "completed", kind: "sale", saleNumber: r["N° vente"], date, items: [], total: c(r.Total), clientId: null, clientName: "",
      payment: { versement: c(r["Versement"]) || c(r["Payé"]), paid: c(r["Payé"]), rendu: c(r.Rendu), reste: 0, method: "cash" },
      note: "", createdBy: admin._id, createdByName: admin.fullName || admin.username, createdAt: date, updatedAt: date, __v: 0 };
    sales.set(r["N° vente"], s);
  }
  const prod = byRef.get(r["Référence"]) || byCode.get(r["Code-barre"]);
  s.items.push({ productId: prod?._id ?? null, reference: prod?.reference ?? r["Référence"], name: r["Désignation"] || "?", quantity: num(r["Quantité"]),
    unitPrice: Math.abs(c(r.Prix)), discount: 0, unitCost: c(r["Prix d'achat"]), lineTotal: c(r["Total ligne"]) });
}
const sv = [...sales.values()];
for (const s of sv) if (s.items.length && s.items.every((i) => i.quantity < 0)) s.kind = "return";
await db.collection("sales").insertMany(sv);

const cnt = {};
for (const n of ["users", "products", "parties", "sales", "purchases", "expenses", "settings", "counters"]) cnt[n] = await db.collection(n).countDocuments();
console.log({ admin: admin.username, extraBarcodes: extra, ...cnt });
await client.close();
