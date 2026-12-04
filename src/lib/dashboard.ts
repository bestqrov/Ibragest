import "server-only";
import { connectDB } from "./db";
import { Expense } from "@/models/Expense";
import { Party } from "@/models/Party";
import { Payment } from "@/models/Payment";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { Sale } from "@/models/Sale";

const TZ = "Africa/Casablanca";

function bounds() {
  const now = new Date();
  const day = new Date(now); day.setHours(0, 0, 0, 0);
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const chartFrom = new Date(day); chartFrom.setDate(chartFrom.getDate() - 13);
  return { day, month, prevMonth, chartFrom };
}

async function salesBlock(from: Date, to?: Date) {
  const match = { status: "completed", date: to ? { $gte: from, $lt: to } : { $gte: from } };
  const [a, c] = await Promise.all([
    Sale.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: "$payment.paid" }, reste: { $sum: "$payment.reste" }, n: { $sum: 1 } } }]),
    Sale.aggregate([{ $match: match }, { $unwind: "$items" }, { $group: { _id: null, cost: { $sum: { $multiply: ["$items.quantity", "$items.unitCost"] } } } }]),
  ]);
  const total: number = a[0]?.total ?? 0;
  const cost = Math.round(c[0]?.cost ?? 0);
  return { total, paid: (a[0]?.paid ?? 0) as number, credit: (a[0]?.reste ?? 0) as number, count: (a[0]?.n ?? 0) as number, margin: total - cost };
}

async function expenseSum(from: Date) {
  const r = await Expense.aggregate([{ $match: { date: { $gte: from } } }, { $group: { _id: null, s: { $sum: "$amount" } } }]);
  return (r[0]?.s as number) ?? 0;
}

export async function dashboardData() {
  await connectDB();
  const { day, month, prevMonth, chartFrom } = bounds();
  const [
    today, thisMonth, lastMonth, expToday, expMonth, purchMonthAgg, clientPayAgg,
    debts, stockAgg, lowStock, recent, perDay, topMonth, expByCat, heldCount,
  ] = await Promise.all([
    salesBlock(day), salesBlock(month), salesBlock(prevMonth, month),
    expenseSum(day), expenseSum(month),
    Purchase.aggregate([{ $match: { date: { $gte: month } } }, { $group: { _id: null, s: { $sum: { $cond: ["$isReturn", { $multiply: ["$total", -1] }, "$total"] } } } }]),
    Payment.aggregate([{ $match: { kind: "client", method: { $ne: "loyalty" }, date: { $gte: day } } }, { $group: { _id: null, s: { $sum: "$amount" } } }]),
    Party.aggregate([{ $match: { balance: { $gt: 0 } } }, { $group: { _id: "$kind", s: { $sum: "$balance" }, n: { $sum: 1 } } }]),
    Product.aggregate([{ $match: { stockManagementEnabled: true } }, { $group: {
      _id: null, value: { $sum: { $multiply: [{ $max: ["$quantity", 0] }, "$purchasePrice"] } },
      alert: { $sum: { $cond: [{ $lte: ["$quantity", "$alertQuantity"] }, 1, 0] } },
    } }]),
    Product.find({ stockManagementEnabled: true, $expr: { $lte: ["$quantity", "$alertQuantity"] } }, "name quantity alertQuantity").sort({ quantity: 1 }).limit(6).lean(),
    Sale.find({ status: "completed" }, "saleNumber date total clientName payment").sort({ date: -1 }).limit(7).lean(),
    Sale.aggregate([{ $match: { status: "completed", date: { $gte: chartFrom } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: TZ } }, total: { $sum: "$total" }, n: { $sum: 1 } } }]),
    Sale.aggregate([{ $match: { status: "completed", date: { $gte: month } } }, { $unwind: "$items" },
      { $group: { _id: { $ifNull: ["$items.productId", "$items.name"] }, name: { $last: "$items.name" }, qty: { $sum: "$items.quantity" }, total: { $sum: "$items.lineTotal" } } },
      { $sort: { total: -1 } }, { $limit: 5 }]),
    Expense.aggregate([{ $match: { date: { $gte: month } } }, { $group: { _id: "$category", s: { $sum: "$amount" } } }, { $sort: { s: -1 } }, { $limit: 5 }]),
    Sale.countDocuments({ status: "held" }),
  ]);
  const [nClients, nSuppliers, nSales, nPurchases, nProducts] = await Promise.all([
    Party.countDocuments({ kind: "client" }), Party.countDocuments({ kind: "supplier" }),
    Sale.countDocuments({ status: "completed" }), Purchase.countDocuments(), Product.estimatedDocumentCount(),
  ]);

  const byDay = new Map(perDay.map((d) => [d._id as string, d]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(chartFrom); d.setDate(d.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { day: key, total: (byDay.get(key)?.total as number) ?? 0, count: (byDay.get(key)?.n as number) ?? 0 };
  });
  const clientPayToday: number = clientPayAgg[0]?.s ?? 0;

  return {
    counts: { clients: nClients, suppliers: nSuppliers, sales: nSales, purchases: nPurchases, products: nProducts },
    today: { ...today, expenses: expToday, clientPayments: clientPayToday, net: today.margin - expToday, cashIn: today.paid + clientPayToday },
    month: { ...thisMonth, expenses: expMonth, purchases: (purchMonthAgg[0]?.s ?? 0) as number, net: thisMonth.margin - expMonth },
    lastMonthTotal: lastMonth.total,
    clientDebt: (debts.find((d) => d._id === "client")?.s ?? 0) as number,
    clientDebtCount: (debts.find((d) => d._id === "client")?.n ?? 0) as number,
    supplierDebt: (debts.find((d) => d._id === "supplier")?.s ?? 0) as number,
    stockValue: Math.round(stockAgg[0]?.value ?? 0), alertCount: (stockAgg[0]?.alert ?? 0) as number, heldCount,
    lowStock: lowStock.map((p) => ({ id: String(p._id), name: p.name, quantity: p.quantity, alert: p.alertQuantity })),
    recent: recent.map((s) => ({
      id: String(s._id), number: s.saleNumber ?? "", date: s.date.toISOString(), total: s.total, client: s.clientName ?? "",
      reste: s.payment?.reste ?? 0, method: s.payment?.method ?? "cash",
    })),
    days,
    top: topMonth.map((p) => ({ name: p.name as string, qty: p.qty as number, total: p.total as number })),
    expByCat: expByCat.map((e) => ({ category: e._id as string, total: e.s as number })),
  };
}
