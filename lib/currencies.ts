/**
 * Currencies offered in the app. A fixed allowlist bounds how many upstream CoinMarketCap calls
 * a visitor can trigger, which protects the API key's monthly credits.
 */
export const CURRENCY_LIST = [
  { code: "NGN", symbol: "₦", name: "Nigerian naira", amount: 50000 },
  { code: "GHS", symbol: "₵", name: "Ghanaian cedi", amount: 500 },
  { code: "KES", symbol: "KSh", name: "Kenyan shilling", amount: 5000 },
  { code: "ZAR", symbol: "R", name: "South African rand", amount: 1000 },
  { code: "EGP", symbol: "E£", name: "Egyptian pound", amount: 2000 },
  { code: "TRY", symbol: "₺", name: "Turkish lira", amount: 2000 },
  { code: "ARS", symbol: "AR$", name: "Argentine peso", amount: 50000 },
  { code: "BRL", symbol: "R$", name: "Brazilian real", amount: 300 },
  { code: "MXN", symbol: "MX$", name: "Mexican peso", amount: 1000 },
  { code: "COP", symbol: "CO$", name: "Colombian peso", amount: 200000 },
  { code: "INR", symbol: "₹", name: "Indian rupee", amount: 5000 },
  { code: "PKR", symbol: "₨", name: "Pakistani rupee", amount: 15000 },
  { code: "BDT", symbol: "৳", name: "Bangladeshi taka", amount: 6000 },
  { code: "IDR", symbol: "Rp", name: "Indonesian rupiah", amount: 800000 },
  { code: "PHP", symbol: "₱", name: "Philippine peso", amount: 3000 },
  { code: "VND", symbol: "₫", name: "Vietnamese dong", amount: 1300000 },
  { code: "UAH", symbol: "₴", name: "Ukrainian hryvnia", amount: 2000 },
  { code: "EUR", symbol: "€", name: "Euro", amount: 50 },
  { code: "GBP", symbol: "£", name: "British pound", amount: 40 },
] as const;

export type Currency = (typeof CURRENCY_LIST)[number]["code"];
export const CURRENCIES: readonly string[] = CURRENCY_LIST.map((c) => c.code);

export function isCurrency(x: string): x is Currency {
  return CURRENCIES.includes(x);
}
