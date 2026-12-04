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
export async function todaySummary() {
  await connectDB();
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const agg = await Sale.aggregate([{ $match: { status: "completed", date: { $gte: start } } }, { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } }]);
  return { total: agg[0]?.total ?? 0, count: agg[0]?.count ?? 0 };
}
