import type { Metadata, Viewport } from "next";
import "@fontsource/archivo/400.css";
import "@fontsource/archivo/600.css";
import "@fontsource/archivo/900.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Safe Harbour: where should your savings have lived?",
  description: "Replays a monthly savings plan in your own currency across cash, stablecoins, tokenised gold and Bitcoin, with a trust check on each. Built on the CoinMarketCap API.",
};

export const viewport: Viewport = { themeColor: "#f2f0ea" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
