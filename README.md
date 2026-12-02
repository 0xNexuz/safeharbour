# Safe Harbour

**Where should your savings have lived, and can you trust it?**

Crypto returns are quoted in dollars. Savers in Nigeria, Turkey or Argentina live in currencies that move against the dollar. Safe Harbour replays a monthly savings plan **in your own currency** across local cash, USDT, USDC, tokenised gold and Bitcoin, ranks how each ended, and puts a trust verdict on every option.

Built for **Build with CMC: API Hackathon, Round 2** (DoraHacks). Track: **Data and Visualisation**.

- Live demo: https://safeharbour-phi.vercel.app
- Demo video: https://youtu.be/Eq3lZhlcCzE
- X post (#BuildwithCMC): https://x.com/magnuskrypt/status/2128114413093671171
- DoraHacks BUIDL: https://dorahacks.io/build/52967

## What it does

1. **Replay.** One deposit on the first day of each month, bought at that day's CoinMarketCap price in your currency, revalued daily.
2. **Verdict.** Options are ranked by final value. Over the captured window (Dec 2025 to Dec 2026) the naira strengthened, so naira cash beat USDT, gold and Bitcoin, which no dollar-quoted chart shows.
3. **Trust.**
   - Stablecoins: daily closes against $1.00. Wobbling at 0.5%, broken at 2%.
   - Tokenised gold: every wrapper from the RWA endpoint compared with the median of liquid wrappers. Wobbling at 0.75%, broken at 3%. Gram-priced wrappers are converted to troy ounces first; wrappers under $100,000 of 24h volume are not judged.
4. **Compare.** The same plan in 19 currencies, sorted by how far the dollar moved against each. Where the dollar gained, stablecoins protected savers; where it fell, local cash did.
5. **Best and worst point.** For every option, the day it stood furthest above and furthest below the money put in.
6. **Read any day.** Move across the chart to see every option's value on that date.
7. **Receipts.** Every number links to the exact CoinMarketCap request and an excerpt of the response. The API key is never shown.

All verdicts are deterministic code in `lib/`. There is no LLM in the loop.

## Design

Monochrome ink on paper. The savings options are filed as index tabs in a drawer, each currency has its own mascot (a "coinling"), and a trail of data fragments drifts off behind it, built from the figures of the current replay.

- **Coinlings are original.** Each is assembled in code from the currency code alone (`components/Mascot.tsx`): a head feature and one accessory chosen by a hash, with the currency symbol on its belly. Nothing national is depicted.
- **Their mood is data.** A coinling smiles where its currency gained on the dollar over the window and sweats where it lost ground.
- **No colour carries meaning.** Lines differ by stroke style and are labelled at their ends; gains and losses use arrows; trust verdicts differ by fill pattern.
- **Motion** is used for arrival and feedback only: tabs rise, the chart wipes in, totals count up, sections reveal on scroll. All of it is switched off under `prefers-reduced-motion`.
- Fonts (Archivo, Space Mono) are bundled with the app; nothing is loaded from a third-party host at runtime.

## CoinMarketCap endpoints used

| Endpoint | Used for |
| --- | --- |
| `GET /v2/cryptocurrency/quotes/historical` | Daily prices of USDT, USDC, PAXG and BTC in the local currency (`convert=NGN` etc.), and USDT/USDC in USD for the peg record |
| `GET /v5/real-world-assets/quotes/latest` | All tokenised-gold wrappers, their issuers, prices and volume |

The comparison table costs one call per currency (USDT in that currency) plus three shared USD series. It derives local gold and Bitcoin prices as USD price times each day's exchange rate, and says so on the page.

Assets are requested by CMC id (`1`, `825`, `3408`, `4705`), not symbol: a `symbol=BTC` lookup returned 14 different assets and cost 32 credits instead of about 4.

## Evidence of a real API call

`data/sample/` holds real responses captured with the owner's key on 2026-12-02 (Basic plan). Excerpt from `GET /v2/cryptocurrency/quotes/historical?symbol=USDT&...&convert=NGN`:

```json
{ "timestamp": "2025-12-08T00:00:00.000Z", "quote": { "NGN": { "price": 1450.9173052575895 } } }
```

The code that makes the call is `lib/cmc.ts`. In the running app, open **Receipts** to see each request and response excerpt; the badge at the top says `LIVE CMC DATA` or `SAMPLE DATA`.

## Run it

```bash
npm install
cp .env.example .env.local   # add CMC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 44 unit tests, no network
```

Without a key the app runs in SAMPLE mode on the captured naira data. `?mode=sample` on the API forces it.

## What the API made possible, and where it got in the way

**Made possible**
- `convert=NGN` on historical quotes gives a local-currency series in one call, with no separate FX source.
- The RWA endpoint returns every wrapper of the same underlying with issuer, price and volume, which is exactly what a cross-wrapper check needs.
- Error messages are precise: the history-limit error names the earliest allowed date, so the app can shorten the window and retry instead of failing.

**Got in the way**
- The Basic plan caps history at 12 months, including RWA history, so longer replays need the Startup tier.
- `symbol=` lookups return every asset sharing the ticker and bill for all of them.
- RWA gold tokens mix units (per gram and per troy ounce) with no unit field, so a naive comparison calls a healthy token 97% off.
- Keyless DEX calls share a small anonymous quota and returned 429 after a handful of requests.
- `/v2/cryptocurrency/ohlcv/historical` and `/v2/cryptocurrency/market-pairs/latest` are not on Basic, so intraday lows and exchange-side price agreement are not available there.

## Honest limits

- Live mode was run by the owner with a real key for NGN, TRY and ARS on 2026-12-02. The other 16 currencies are offered but not individually checked; one that CoinMarketCap rejects shows as "unavailable" instead of a number.
- The fetch layer was changed after that run (durable caching, fixed window). It is covered by mocked tests and needs one more live check on the deployment.
- Returns are nominal, not inflation-adjusted.
- CoinMarketCap's fiat rates can differ from street or peer-to-peer rates.
- USDC in naira in SAMPLE mode is derived (USDC/USD times USDT/NGN). Live mode fetches it directly.
- This replays the past. It is not a forecast and not financial advice.

## Protecting the API key

- The key is read from `CMC_API_KEY` on the server and sent only as a request header. Tests assert it never appears in a URL, a receipt or an error.
- Currencies are a fixed allowlist and the data window is fixed, so a visitor cannot vary the upstream request. Responses are cached for 24 hours in Next's Data Cache. Worst case is about 100 upstream calls a day.
- The app's own routes are rate limited per client address (60 a minute for a replay, 12 for the comparison). This is best effort on serverless, since each instance counts separately.
- Inputs are validated strictly (`amount=1e5`, `currency=NGN&convert=EUR` and impossible dates are refused).

## Not built yet

Live cross-venue peg check from DEX pools, and a Blockscout on-chain supply signal (labelled as non-CMC data).

## Licence

MIT. See `LICENSE`.
