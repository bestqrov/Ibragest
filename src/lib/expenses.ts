import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { parseMoney } from "./money";
import { asMethod } from "./payMethods";
import type { CurrentUser } from "./auth";
import { Expense } from "@/models/Expense";

export type ExpenseErrors = Partial<Record<"date" | "category" | "amount", "required" | "invalidNumber">>;

export async function saveExpense(user: CurrentUser, id: string | null, input: { date: string; category: string; label: string; amount: string; method: string }) {
  const errors: ExpenseErrors = {};
  const date = input.date ? new Date(`${input.date}T12:00:00`) : null;
  if (!date || Number.isNaN(date.getTime())) errors.date = "required";
  const category = input.category.trim();
  if (!category) errors.category = "required";
  const amount = parseMoney(input.amount);
  if (!amount) errors.amount = amount === null ? "invalidNumber" : "required";
  if (Object.keys(errors).length) return { errors };
  const method = asMethod(input.method);
  await connectDB();
  const data = { date: date!, category, label: input.label.trim(), amount: amount!, method };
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
    rows: docs.map((d) => ({ id: String(d._id), date: d.date.toISOString().slice(0, 10), category: d.category, label: d.label, amount: d.amount, method: d.method })),
    total, page, pages, byCategory: byCat.map((c) => ({ category: c._id as string, total: c.s as number })),
    sum: byCat.reduce((s, c) => s + c.s, 0), categories: (categories as string[]).sort(),
  };
}
