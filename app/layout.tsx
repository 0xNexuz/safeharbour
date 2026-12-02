import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Safe Harbour: where should your savings have lived?",
  description: "Replays a monthly savings plan in your own currency across cash, stablecoins, tokenised gold and Bitcoin, with a trust check on each. Built on the CoinMarketCap API.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
