import "server-only";
import { connectDB } from "./db";
import { Expense } from "@/models/Expense";
import { Party } from "@/models/Party";
import { Purchase } from "@/models/Purchase";
import { Sale } from "@/models/Sale";

export async function statistics(fromStr: string, toStr: string) {
  await connectDB();
  const from = new Date(`${fromStr}T00:00:00`);
  const to = new Date(`${toStr}T23:59:59.999`);
  const range = { date: { $gte: from, $lte: to } };
  const done = { status: "completed", ...range };

  const [salesAgg, costAgg, byDay, topProducts, byMethod, purchasesAgg, expensesAgg, debts] = await Promise.all([
    Sale.aggregate([{ $match: done }, { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: "$payment.paid" }, reste: { $sum: "$payment.reste" }, count: { $sum: 1 } } }]),
    Sale.aggregate([{ $match: done }, { $unwind: "$items" }, { $group: { _id: null, cost: { $sum: { $multiply: ["$items.quantity", "$items.unitCost"] } } } }]),
    Sale.aggregate([
      { $match: done },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: "Africa/Casablanca" } }, total: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      { $match: done }, { $unwind: "$items" },
      { $group: { _id: { $ifNull: ["$items.productId", "$items.name"] }, name: { $last: "$items.name" }, qty: { $sum: "$items.quantity" }, total: { $sum: "$items.lineTotal" },
        margin: { $sum: { $subtract: ["$items.lineTotal", { $multiply: ["$items.quantity", "$items.unitCost"] }] } } } },
      { $sort: { total: -1 } }, { $limit: 15 },
    ]),
    Sale.aggregate([{ $match: done }, { $group: { _id: "$payment.method", total: { $sum: "$payment.paid" } } }]),
    Purchase.aggregate([{ $match: range }, { $group: { _id: null, total: { $sum: { $cond: ["$isReturn", { $multiply: ["$total", -1] }, "$total"] } }, count: { $sum: 1 } } }]),
    Expense.aggregate([{ $match: range }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Party.aggregate([{ $match: { balance: { $gt: 0 } } }, { $group: { _id: "$kind", s: { $sum: "$balance" } } }]),
  ]);

  const revenue = salesAgg[0]?.total ?? 0;
  const cost = Math.round(costAgg[0]?.cost ?? 0);
  const expenses = expensesAgg[0]?.total ?? 0;
  return {
    revenue, salesCount: salesAgg[0]?.count ?? 0, collected: salesAgg[0]?.paid ?? 0, creditGiven: salesAgg[0]?.reste ?? 0,
    cost, grossMargin: revenue - cost, expenses, netResult: revenue - cost - expenses,
    purchases: purchasesAgg[0]?.total ?? 0, purchasesCount: purchasesAgg[0]?.count ?? 0,
    clientDebt: debts.find((d) => d._id === "client")?.s ?? 0, supplierDebt: debts.find((d) => d._id === "supplier")?.s ?? 0,
    byDay: byDay.map((d) => ({ day: d._id as string, total: d.total as number, count: d.count as number })),
    topProducts: topProducts.map((p) => ({ name: p.name as string, qty: p.qty as number, total: p.total as number, margin: Math.round(p.margin) })),
    byMethod: byMethod.map((m) => ({ method: (m._id ?? "cash") as string, total: m.total as number })),
  };
}

/** Indicateurs de l'accueil (aujourd'hui). */
/** Ventes depuis « from » : total, nombre et bénéfice (ventes − prix d'achat des articles vendus, même calcul que Statistiques). */
export async function salesSummary(from: Date) {
  await connectDB();
  const match = { $match: { status: "completed", date: { $gte: from } } };
  const [agg, costAgg] = await Promise.all([
    Sale.aggregate([match, { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } }]),
    Sale.aggregate([match, { $unwind: "$items" }, { $group: { _id: null, c: { $sum: { $multiply: ["$items.quantity", { $ifNull: ["$items.unitCost", 0] }] } } } }]),
  ]);
  const total: number = agg[0]?.total ?? 0;
  return { total, count: (agg[0]?.count ?? 0) as number, profit: Math.round(total - (costAgg[0]?.c ?? 0)) };
}

/** Aujourd'hui, cette semaine (depuis lundi), ce mois, cette année. */
export async function periodSummaries() {
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const week = new Date(day); week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
  const month = new Date(day.getFullYear(), day.getMonth(), 1);
  const year = new Date(day.getFullYear(), 0, 1);
  const [today, w, m, y] = await Promise.all([salesSummary(day), salesSummary(week), salesSummary(month), salesSummary(year)]);
  return { today, week: w, month: m, year: y };
}

export type StatTab = "bons" | "retours" | "sorties" | "achats" | "retours-achat" | "entrees" | "generale";
export type StatRow = { id: string; numero: string; date: string; cells: number[] };

/** Écran Statistiques façon Gesfots : liste par onglet + totaux du pied. */
export async function statsTab(tab: StatTab, fromStr: string, toStr: string) {
  await connectDB();
  const { StockMovement } = await import("@/models/StockMovement");
  const from = new Date(`${fromStr}T00:00:00`);
  const to = new Date(`${toStr}T23:59:59.999`);
  const range = { date: { $gte: from, $lte: to } };
  let rows: StatRow[] = [];

  if (tab === "bons" || tab === "retours") {
    const sales = await Sale.find({ status: "completed", kind: tab === "bons" ? "sale" : "return", ...range }).sort({ date: 1 }).lean();
    rows = sales.map((x) => {
      const remise = x.items.reduce((a, i) => a + (x.kind !== "return" && i.quantity < 0 ? -1 : 1) * (i.discount ?? 0), 0);
      const cost = x.items.reduce((a, i) => a + i.quantity * (i.unitCost ?? 0), 0);
      return { id: String(x._id), numero: x.saleNumber ?? "", date: x.date.toISOString(),
        cells: [remise, x.total, x.payment?.versement ?? 0, x.payment?.rendu ?? 0, x.payment?.reste ?? 0, Math.round(x.total - cost)] };
    });
  } else if (tab === "achats" || tab === "retours-achat") {
    const ps = await Purchase.find({ isReturn: tab === "retours-achat", ...range }).sort({ date: 1 }).lean();
    rows = ps.map((p) => ({ id: String(p._id), numero: p.number, date: p.date.toISOString(), cells: [p.total, p.paid ?? 0, p.remaining ?? 0] }));
  } else if (tab === "entrees" || tab === "sorties") {
    const ms = await StockMovement.aggregate([
      { $match: { type: tab === "entrees" ? "entry" : "exit", ...range } },
      { $group: { _id: { $ifNull: ["$docNumber", "$_id"] }, date: { $min: "$date" }, lines: { $sum: 1 }, qty: { $sum: { $abs: "$quantity" } } } },
      { $sort: { date: 1 } },
    ]);
    rows = ms.map((m) => ({ id: String(m._id), numero: String(m._id), date: new Date(m.date).toISOString(), cells: [m.lines, m.qty] }));
  } else {
    const day = (f: string) => ({ $dateToString: { format: "%Y-%m-%d", date: f, timezone: "Africa/Casablanca" } });
    const [s, p, e] = await Promise.all([
      // Retours = bons « Retour » + articles repris dans un bon de vente ; ventes = le reste (la somme des deux ne change pas).
      Sale.aggregate([{ $match: { status: "completed", ...range } },
        { $addFields: { back: { $cond: [{ $eq: ["$kind", "return"] }, "$total", { $sum: { $map: { input: "$items", as: "i", in: { $min: ["$$i.lineTotal", 0] } } } }] } } },
        { $group: { _id: day("$date"), v: { $sum: { $subtract: ["$total", "$back"] } }, r: { $sum: "$back" } } }]),
      Purchase.aggregate([{ $match: range }, { $group: { _id: day("$date"), a: { $sum: { $cond: ["$isReturn", { $multiply: ["$total", -1] }, "$total"] } } } }]),
      Expense.aggregate([{ $match: range }, { $group: { _id: day("$date"), c: { $sum: "$amount" } } }]),
    ]);
    const map = new Map<string, number[]>();
    const get = (k: string) => map.get(k) ?? (map.set(k, [0, 0, 0, 0]), map.get(k)!);
    s.forEach((x) => { get(x._id)[0] = x.v; get(x._id)[1] = x.r; });
    p.forEach((x) => { get(x._id)[2] = x.a; });
    e.forEach((x) => { get(x._id)[3] = x.c; });
    rows = [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, c]) => ({ id: k, numero: "", date: `${k}T12:00:00`, cells: c }));
  }

  // Pied : chiffre d'affaire, bénéfices, charges, bénéfice net (sur toute la période).
  const [agg, costAgg, exp] = await Promise.all([
    Sale.aggregate([{ $match: { status: "completed", ...range } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
    Sale.aggregate([{ $match: { status: "completed", ...range } }, { $unwind: "$items" }, { $group: { _id: null, c: { $sum: { $multiply: ["$items.quantity", "$items.unitCost"] } } } }]),
    Expense.aggregate([{ $match: range }, { $group: { _id: null, t: { $sum: "$amount" } } }]),
  ]);
  const ca = agg[0]?.total ?? 0;
  const benefices = Math.round(ca - (costAgg[0]?.c ?? 0));
  const charges = exp[0]?.t ?? 0;
  return { rows, ca, benefices, charges, net: benefices - charges };
}
