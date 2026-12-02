<h1 align="center">Safe Harbour</h1>

<p align="center"><b>Where should your savings have lived, and can you trust it?</b></p>

<p align="center">
  <a href="https://safeharbour-phi.vercel.app"><b>Live demo</b></a> ·
  <a href="https://youtu.be/Eq3lZhlcCzE">Demo video</a> ·
  <a href="https://dorahacks.io/build/52967">DoraHacks BUIDL</a> ·
  <a href="https://x.com/magnuskrypt/status/2128114413093671171">X post</a>
</p>

<p align="center"><img src="docs/img/hero.jpg" alt="Safe Harbour home screen: the headline, a currency mascot sitting in a drawer of index tabs, and a trail of data fragments" width="900"></p>

Built for **Build with CMC: API Hackathon, Round 2**. Track: **Data and Visualisation**.

## The problem

Crypto is quoted in dollars. Most savers are not paid in dollars.

- **A stablecoin is a promise, and promises break.** TerraUSD fell to $0.17 in May 2022. USDC, fully backed, touched $0.87 in March 2023.
- **Your own currency moves too.** The naira went from 477 to 750 per dollar in a day in June 2023. Argentina's official rate went from 366 to 800 overnight in December 2023.
- **Sometimes it moves the other way.** From December 2025 to December 2026 the naira gained on the dollar, so a Nigerian saving in USDT ended with less than one who kept cash.

No dollar chart answers the question a saver actually has.

## What it does

Pick your currency and a monthly amount. Safe Harbour replays a year of saving in local cash, USDT, USDC, tokenised gold and Bitcoin, all valued **in your own currency**, ranks how each ended, and puts a trust verdict on every option.

**Same year, same plan, opposite answers:**

<table>
  <tr>
    <td width="50%"><img src="docs/img/verdict-turkey.png" alt="Verdict for Turkish lira: USDC held your savings best"></td>
    <td width="50%"><img src="docs/img/verdict-nigeria.png" alt="Verdict for Nigerian naira: keeping cash beat every option"></td>
  </tr>
  <tr>
    <td align="center">Turkey: stablecoins won</td>
    <td align="center">Nigeria: cash won</td>
  </tr>
</table>

<p align="center"><img src="docs/img/switch.gif" alt="Switching between currencies changes the verdict" width="760"></p>

### Replay any day

One deposit on the first day of each month, bought at that day's price. Drag across the chart to read every option on any date. Circles mark each option's best point.

<p align="center"><img src="docs/img/chart.png" alt="Replay chart with a daily readout for cash, USDT, USDC, gold and Bitcoin" width="820"></p>

### The same plan in 19 currencies

Sorted by how far the dollar moved against each one. Where the dollar gained, stablecoins protected savers. Where it fell, local cash did.

<p align="center"><img src="docs/img/compare.png" alt="Comparison table across currencies" width="820"></p>

### Can you trust it?

Fixed rules, no opinions, no LLM.

- **Stablecoins:** daily closes against $1.00. Wobbling at 0.5%, broken at 2%.
- **Tokenised gold:** every wrapper from the RWA endpoint against the median of the liquid ones. Wobbling at 0.75%, broken at 3%.

<p align="center"><img src="docs/img/trust.png" alt="Stablecoin peg record and tokenised gold wrapper checks" width="820"></p>

### Every number has a receipt

Open the drawer to see the exact CoinMarketCap request and an excerpt of the response behind each figure. The API key is never shown.

<p align="center"><img src="docs/img/receipts.png" alt="Receipts drawer listing each API call" width="820"></p>

### The coinlings

One mascot per currency, generated in code from the currency code alone. A coinling smiles where its currency gained on the dollar over the year and sweats where it lost.

<p align="center"><img src="docs/img/coinlings.png" alt="Row of 19 currency mascots" width="900"></p>

## CoinMarketCap API

| Endpoint | Used for |
| --- | --- |
| `GET /v2/cryptocurrency/quotes/historical` | Daily prices of USDT, USDC, PAXG and BTC converted into the local currency, and USDT and USDC in USD for the peg record |
| `GET /v5/real-world-assets/quotes/latest` | Every tokenised-gold wrapper with issuer, price and volume |

**Evidence of a real call.** The code is in [`lib/cmc.ts`](lib/cmc.ts). An excerpt of a real response to `GET /v2/cryptocurrency/quotes/historical?symbol=USDT&interval=1d&convert=NGN`:

```json
{ "timestamp": "2025-12-08T00:00:00.000Z", "quote": { "NGN": { "price": 1450.9173052575895 } } }
```

More captured responses are in [`data/sample/`](data/sample), and the live app shows every call under **Receipts**.

**What the API made possible**

- `convert=NGN` on historical quotes gives a local-currency series in one call, with no separate FX source.
- The RWA endpoint returns every wrapper of the same asset with issuer, price and volume, which is exactly what a cross-wrapper check needs.
- Errors are precise. The history-limit error names the earliest allowed date, so the app shortens its window and retries instead of failing.

**Where it got in the way**

- The Basic plan caps history at 12 months, including RWA history.
- A `symbol=BTC` lookup returned 14 different assets and billed 32 credits instead of about 4. The app requests by CMC id.
- RWA gold tokens mix units (per gram and per troy ounce) with no unit field, so a naive comparison calls a healthy token 97% off.
- Keyless DEX calls share a small anonymous quota and returned 429 after a handful of requests.
- OHLCV history and market pairs are not on the Basic plan.

## Run it

```bash
npm install
cp .env.example .env.local   # add your CMC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 44 unit tests, no network
```

Without a key the app runs in **sample mode** on real captured naira data, and says so on screen.

## How it is built

- **Stack:** Next.js 15, React 19, TypeScript, hand-written SVG for the chart and mascots, Vitest.
- **Verdicts are pure functions** in [`lib/replay.ts`](lib/replay.ts) and [`lib/trust.ts`](lib/trust.ts), tested against real captured responses.
- **The API key stays on the server.** Tests assert it never appears in a URL, a receipt or an error.
- **Credits are protected.** Currencies are a fixed list, the data window is fixed, responses are cached for 24 hours, and the app's own routes are rate limited.
- **No colour carries meaning.** Lines differ by stroke style, gains and losses use arrows, and all motion is off for users who prefer reduced motion.

## Limits

- Returns are nominal, not adjusted for inflation.
- CoinMarketCap's fiat rates can differ from street or peer-to-peer rates.
- In the comparison table, local gold and Bitcoin prices are derived from USD prices and each day's exchange rate. The page says so.
- The window is the last 12 months, the limit of the API plan in use.
- This is a replay of the past. It is not a forecast and not financial advice.

## Licence

MIT. See [`LICENSE`](LICENSE).
