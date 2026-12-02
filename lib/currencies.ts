/**
 * Currencies offered in the app. A fixed allowlist bounds how many upstream CoinMarketCap calls
 * a visitor can trigger, which protects the API key's monthly credits.
 */
export const CURRENCY_LIST = [
  { code: "NGN", name: "Nigerian naira", amount: 50000 },
  { code: "GHS", name: "Ghanaian cedi", amount: 500 },
  { code: "KES", name: "Kenyan shilling", amount: 5000 },
  { code: "ZAR", name: "South African rand", amount: 1000 },
  { code: "EGP", name: "Egyptian pound", amount: 2000 },
  { code: "TRY", name: "Turkish lira", amount: 2000 },
  { code: "ARS", name: "Argentine peso", amount: 50000 },
  { code: "BRL", name: "Brazilian real", amount: 300 },
  { code: "MXN", name: "Mexican peso", amount: 1000 },
  { code: "COP", name: "Colombian peso", amount: 200000 },
  { code: "INR", name: "Indian rupee", amount: 5000 },
  { code: "PKR", name: "Pakistani rupee", amount: 15000 },
  { code: "BDT", name: "Bangladeshi taka", amount: 6000 },
  { code: "IDR", name: "Indonesian rupiah", amount: 800000 },
  { code: "PHP", name: "Philippine peso", amount: 3000 },
  { code: "VND", name: "Vietnamese dong", amount: 1300000 },
  { code: "UAH", name: "Ukrainian hryvnia", amount: 2000 },
  { code: "EUR", name: "Euro", amount: 50 },
  { code: "GBP", name: "British pound", amount: 40 },
] as const;

export type Currency = (typeof CURRENCY_LIST)[number]["code"];
export const CURRENCIES: readonly string[] = CURRENCY_LIST.map((c) => c.code);

export function isCurrency(x: string): x is Currency {
  return CURRENCIES.includes(x);
}
