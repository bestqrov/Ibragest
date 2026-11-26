export const PERMISSIONS = ["editPrice", "viewPurchasePrices", "manageProducts", "manageStock", "managePurchases", "manageExpenses", "viewStatistics"] as const;
export type Permission = (typeof PERMISSIONS)[number];
