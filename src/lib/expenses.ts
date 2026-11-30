import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { parseMoney } from "./money";
import { asMethod } from "./payMethods";
import type { CurrentUser } from "./auth";
import { Expense } from "@/models/Expense";

export type ExpenseErrors = Partial<Record<"date" | "category" | "amount" | "payRef" | "payDue", "required" | "invalidNumber">>;

export async function saveExpense(user: CurrentUser, id: string | null, input: { date: string; category: string; label: string; amount: string; method: string; payRef?: string; payBank?: string; payDue?: string; payLast4?: string }) {
  const errors: ExpenseErrors = {};
  const date = input.date ? new Date(`${input.date}T12:00:00`) : null;
  if (!date || Number.isNaN(date.getTime())) errors.date = "required";
  const category = input.category.trim();
  if (!category) errors.category = "required";
  const amount = parseMoney(input.amount);
  if (!amount) errors.amount = amount === null ? "invalidNumber" : "required";
  const method = asMethod(input.method);
  // Informations du paiement selon le mode (vidées pour les espèces).
  const clip = (v: string | undefined, n: number) => (v ?? "").trim().slice(0, n);
  const pay = { payRef: "", payBank: "", payDue: null as Date | null, payLast4: "" };
  if (method === "check" || method === "transfer" || method === "card" || method === "other") pay.payRef = clip(input.payRef, 60);
  if (method === "check" || method === "transfer") pay.payBank = clip(input.payBank, 60);
  if (method === "card") pay.payLast4 = clip(input.payLast4, 4).replace(/\D/g, "");
  if (method === "check") {
    if (!pay.payRef) errors.payRef = "required";
    if (input.payDue) {
      const d = new Date(`${input.payDue}T12:00:00`);
      if (Number.isNaN(d.getTime())) errors.payDue = "required"; else pay.payDue = d;
    }
  }
  if (Object.keys(errors).length) return { errors };
  await connectDB();
  const data = { date: date!, category, label: input.label.trim(), amount: amount!, method, ...pay };
  if (id && Types.ObjectId.isValid(id)) {
    await Expense.updateOne({ _id: id }, { $set: data });
    return { id };
  }
  const d = await Expense.create({ ...data, createdBy: new Types.ObjectId(user.id) });
  return { id: String(d._id) };
}

export async function deleteExpense(id: string) {
  if (!Types.ObjectId.isValid(id)) return;
  await connectDB();
  await Expense.deleteOne({ _id: id });
}

export async function listExpenses(f: { from?: string; to?: string; category?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  const date: Record<string, Date> = {};
  if (f.from) date.$gte = new Date(`${f.from}T00:00:00`);
  if (f.to) date.$lte = new Date(`${f.to}T23:59:59.999`);
  if (Object.keys(date).length) filter.date = date;
  if (f.category) filter.category = f.category;
  const size = 40;
  const total = await Expense.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, byCat, categories] = await Promise.all([
    Expense.find(filter).sort({ date: -1 }).skip((page - 1) * size).limit(size).lean(),
    Expense.aggregate([{ $match: filter }, { $group: { _id: "$category", s: { $sum: "$amount" } } }, { $sort: { s: -1 } }]),
    Expense.distinct("category"),
  ]);
  return {
    rows: docs.map((d) => ({ id: String(d._id), date: d.date.toISOString().slice(0, 10), category: d.category, label: d.label, amount: d.amount, method: d.method,
      payRef: d.payRef ?? "", payBank: d.payBank ?? "", payDue: d.payDue ? d.payDue.toISOString().slice(0, 10) : "", payLast4: d.payLast4 ?? "" })),
    total, page, pages, byCategory: byCat.map((c) => ({ category: c._id as string, total: c.s as number })),
    sum: byCat.reduce((s, c) => s + c.s, 0), categories: (categories as string[]).sort(),
  };
}

export async function getExpense(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Expense.findById(id).lean();
  if (!d) return null;
  return {
    id: String(d._id), date: d.date.toISOString().slice(0, 10), category: d.category, label: d.label, amount: d.amount, method: d.method,
    payRef: d.payRef ?? "", payBank: d.payBank ?? "", payDue: d.payDue ? d.payDue.toISOString().slice(0, 10) : "", payLast4: d.payLast4 ?? "",
  };
}
