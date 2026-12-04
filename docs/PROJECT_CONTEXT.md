# Project context: Safe Harbour

_Last updated: 2026-12-02_

## Goal
Entry for Build with CMC: API Hackathon, Round 2 (DoraHacks), Data and Visualisation track.
Submissions close Wed 9 Dec 2026, 23:59 UTC. Prizes are API grants and swag, no cash.

## Approved direction (APPROVED by owner, 2026-12-02)
One question: "Where should I keep my savings, and can I trust it?" Returns replay in local currency plus a trust verdict per option. Staying on the CMC Basic plan for now; Blockscout may be added as a labelled extra signal.

## Status
| Item | State |
| --- | --- |
| Replay engine (`lib/replay.ts`) | VERIFIED: unit tests on real captured data |
| Peg record and gold parity (`lib/trust.ts`) | VERIFIED: unit tests on real captured data |
| API route, sample mode | VERIFIED: built, started, queried; input validation checked |
| Page (desktop and mobile) | VERIFIED in sample mode by screenshot; no console errors |
| Live CMC fetch (`lib/cmc.ts`) | VERIFIED by owner locally for NGN, TRY, ARS (v1). Rewritten since (Data Cache, fixed window): mocked tests pass, live re-check on deployment PENDING |
| 19-currency allowlist | IMPLEMENTED; 16 currencies UNVERIFIED against live CMC |
| Compare table (`lib/compare.ts`, `/api/compare`) | IMPLEMENTED; core VERIFIED by unit tests; live UNVERIFIED |
| Best/worst point per option | VERIFIED by unit tests |
| Live DEX cross-venue peg check | PLANNED: keyless quota hit 429; holders needs `tokenAddress`; security-detail params unknown |
| Blockscout supply signal | PLANNED: `/api/v2/tokens/{address}` confirmed reachable by owner |
| Deploy | DONE: safeharbour-phi.vercel.app, live mode confirmed by owner |
| Demo video | DONE: https://youtu.be/Eq3lZhlcCzE (1:54, narrated) |
| X post | POSTED by owner: https://x.com/magnuskrypt/status/2128114413093671171 |
| DoraHacks BUIDL | CREATED by owner: https://dorahacks.io/build/52967 |
| Hackathon submission form (X post URL field) | UNVERIFIED: owner to confirm it was submitted |

## Evidence
- 2026-12-02: `npx vitest run` 17 passed; `npx next build` succeeded; `npx tsc --noEmit` clean.
- 2026-12-02: `GET /api/harbour?currency=NGN&amount=50000` returned 200 in sample mode; bad currency, amount and start each returned 400.
- Owner's probe on Basic plan: 12-month daily history in NGN works; RWA latest works; RWA history, OHLCV and market-pairs are refused.

- 2026-12-02 (later): `npx vitest run` 40 passed in 3 files; build and typecheck clean; route fuzzing returned 400 for `currency=usd`, `currency=NGN&convert=EUR`, `amount=1e5|0x10|-1|99999999999999`, `start=2026-13-45`; security headers present.
- Owner screenshots, live mode: TRY USDC +10.4%, ARS USDC +9.9%, both with USDT/USDC "holding".

- 2026-12-02: Owner confirmed LIVE mode on the Vercel deployment (safeharbour-phi.vercel.app) for PKR; one receipt showed 0 credits with an earlier timestamp, consistent with the Data Cache serving it.
- 2026-12-02: Chart hover readout, collapsed receipts and removal of the public credit count checked in a headless browser (desktop and mobile), no console errors; 40 tests pass.

- 2026-12-02: Owner confirmed on the deployment that all 19 currencies load and the comparison table fills in.
- 2026-12-02: UI redesigned (monochrome, drawer and index tabs, coinling mascots, motion). Checked in a headless browser in sample mode: 21 mascots, 19 picker tabs, chart hover readout, drawer opens, reduced-motion shows all content, no console errors, no horizontal overflow at 1280 and 390 px. 40 tests pass. Not yet seen in live mode.

- 2026-12-02: Phone layout reworked (chart redrawn taller below 560 px, tables fitted without sideways scroll, touch targets, lighter hero). Checked at 360, 390 and 430 px with touch emulation: no page or table overflow, tap on chart updates the readout, no console errors.

- 2026-12-02: MIT licence added; per-client rate limit on both API routes (best effort per instance) with 4 unit tests; 44 tests pass. Demo video cut (1:54). README still needs the video and X post links.

## Known facts from the data
- Dec 2025 to Dec 2026: USDT/NGN fell from about 1451 to 1356, so naira cash beat USDT, PAXG and BTC in naira terms.
- USDC stayed within 0.05% of $1 on daily closes.
- CGO and VNXAU gold tokens are priced per gram.

## Decision log
- 2026-12-02: Dropped "Exit Check" (an existing entry, Covex, already covers it).
- 2026-12-02: Combined Local Lens and Peg Check into Safe Harbour.
- 2026-12-02: Owner chose to stay on Basic for now.
- 2026-12-02: Chart plots value against money put in, not absolute value, so differences are readable.

- 2026-12-02: Owner authorised GitHub repo `0xNexuz/safeharbour` and a Vercel deploy. Owner asked for more currencies, best point per option and a cross-currency comparison.
- 2026-12-02: Owner supplied three monochrome references (ink-cartoon site, filing-drawer poster, dissolving-head poster) and asked for one combined original artwork with currency mascots. Motifs taken: thick ink outlines and halftone, index tabs and a drawer, a drifting trail of fragments. No characters, wording or layouts copied.
- 2026-12-02: Compare table uses derived local prices to stay inside the Basic plan's 50 requests a minute.

- 2026-12-02: Owner published the video, X post and BUIDL; README links filled in.

- 2026-12-04: Owner found the option rows did nothing on tap or click and only the underlined name worked in the compare table. Option rows now isolate that option on the chart (others fade, best and worst points marked, readout shows the dates; legend items and end labels do the same, tap again or Show all to clear). Whole compare rows now replay that currency. Checked in headless Chrome with mouse and with touch emulation at 390 px, plus keyboard Enter on the row button. The compare table was tested against a stubbed response because sample mode only covers NGN. 44 tests pass.

## Next authorised action
Owner confirms the comparison table on the deployment and which currencies show "unavailable". Then: DEX cross-venue peg check, Blockscout signal, demo video, X post, DoraHacks BUIDL.
