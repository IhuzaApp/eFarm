import clsx, { type ClassValue } from "clsx";

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

export const CURRENCY = "RWF";

/** Amounts are in Rwandan francs. Whole francs show without decimals, and a fraction is kept if there is one. */
export const formatMoney = (n: number) =>
  `${n < 0 ? "-" : ""}${CURRENCY}\u00a0${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** A short form for chart axes, for example RWF 1.2k. */
export const formatMoneyShort = (n: number) =>
  `${CURRENCY}\u00a0${Math.abs(n) >= 1000 ? `${Math.round(n / 100) / 10}k` : Math.round(n)}`;
