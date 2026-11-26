export const PAY_METHODS = ["cash", "card", "check", "transfer", "other"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const asMethod = (v: unknown): PayMethod => (PAY_METHODS.includes(v as PayMethod) ? (v as PayMethod) : "cash");
