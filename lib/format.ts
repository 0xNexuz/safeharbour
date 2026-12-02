/** Money in the local currency. Uses the ISO code when the symbol would be a bare "$", which reads as US dollars. */
export function money(n: number, currency: string): string {
  const narrow = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
  const symbol = narrow.formatToParts(n).find((p) => p.type === "currency")?.value ?? "";
  if (symbol === "$" || symbol === currency) {
    return `${currency} ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n)}`;
  }
  return narrow.format(n);
}

export function pct(n: number): string {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return "0.0%";
  return `${r > 0 ? "+" : ""}${r.toFixed(1)}%`;
}
