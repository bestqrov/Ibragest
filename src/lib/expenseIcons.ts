import {
  BadgeCheck, Building, Calculator, Car, Cloud, Coffee, CreditCard, Droplet, FileText, Fuel, Gift, HandHeart, HeartPulse, Home, Landmark,
  Megaphone, Monitor, MoreHorizontal, Package, Paperclip, Percent, Phone, Printer, Repeat, Scale, Shield, Sparkles, SquareParking,
  Stamp, Truck, Users, Utensils, Wifi, Wrench, Zap, Building2, type LucideIcon,
} from "lucide-react";
import { EXPENSE_GROUPS } from "./expenseTypes";

export const ICONS: Record<string, LucideIcon> = {
  home: Home, zap: Zap, droplet: Droplet, wifi: Wifi, phone: Phone, building: Building, shield: Shield, sparkles: Sparkles, users: Users,
  badge: BadgeCheck, heart: HeartPulse, gift: Gift, utensils: Utensils, percent: Percent, landmark: Landmark, file: FileText, stamp: Stamp,
  bank: Building2, card: CreditCard, repeat: Repeat, fuel: Fuel, car: Car, truck: Truck, wrench: Wrench, parking: SquareParking,
  paperclip: Paperclip, printer: Printer, monitor: Monitor, cloud: Cloud, megaphone: Megaphone, package: Package, calculator: Calculator,
  scale: Scale, coffee: Coffee, hand: HandHeart, more: MoreHorizontal,
};
export const COLORS: Record<string, string> = {
  blue: "bg-blue-100 text-blue-700", violet: "bg-violet-100 text-violet-700", red: "bg-red-100 text-red-700", cyan: "bg-cyan-100 text-cyan-700",
  amber: "bg-amber-100 text-amber-700", emerald: "bg-emerald-100 text-emerald-700", slate: "bg-slate-200 text-slate-700", orange: "bg-orange-100 text-orange-700",
};

export const typeIcon = (fr: string): { Icon: LucideIcon; color: string } => {
  for (const g of EXPENSE_GROUPS) for (const i of g.items) if (i.fr === fr) return { Icon: ICONS[i.icon] ?? MoreHorizontal, color: COLORS[g.color] };
  return { Icon: MoreHorizontal, color: COLORS.slate };
};

