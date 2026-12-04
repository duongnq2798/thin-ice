# Thin Ice — browser verification (production build, http://localhost:3031)

Run 2026-12-04 ~05:50 UTC, headless Microsoft Edge via playwright-core. No app source edited; server not restarted.
Scripts: `tools/video/verify-p0.mjs` (pages), `tools/video/verify-p0-tasks.mjs` (interactions).
Raw results: `_pages.json`, `_tasks.json` (a, c, d, e) and `_tasks-b.json` (b, re-run after a locator fix in the test script; the b entry in `_tasks.json` is the failed first attempt and can be ignored).

## Summary

| Check | 390 | 1440 |
|---|---|---|
| 1. Six pages load, text + full-page screenshot saved | PASS | PASS |
| 1. No sideways scroll (scrollWidth == innerWidth) | PASS (390/390 on all 6) | PASS (1440/1440 on all 6) |
| 1. Console errors | PASS (0 on all 6) | PASS (0 on all 6) |
| 1. Failed requests / HTTP >= 400 | PASS (0 on all 6) | PASS (0 on all 6) |
| 2a. "bonk" search -> first suggestion -> real BONK mint | PASS | PASS |
| 2b. Amount quote $500 | PASS | PASS |
| 2b. Token mode toggle + 5,000,000 BONK | PASS | PASS |
| 2b. Rapid typing 5 -> 50 -> 500 ends on the $500 result | PASS | PASS |
| 2c. "Open in Phantom" with no wallet extension | Shown only with a touch (coarse) pointer; href correct. See notes | Not shown (by design: desktop pointer) |
| 2d. Demo link scrolls to video block | PASS | PASS |
| 2d. Poster loads 200 | PASS | PASS |
| 2d. No /demo.mp4 download before play | PASS | PASS |
| 2e. "Where do I find an address?" opens with Tab + Enter | PASS | PASS |

No failures found.

## 1. Page audit

Files: `<name>.<w>.txt` and `<name>.<w>.png` for home, wallet-jupiter, wallet-binance, token-bonk, check, limits at 390 and 1440. Wait = load, wallet pages also wait for the streamed report to replace the skeleton, then networkidle + 4 s.

| Page | w | Time to settled (ms) | scrollWidth / innerWidth | Console errors | Failed / >=400 |
|---|---|---|---|---|---|
| home | 1440 | 6531 | 1440 / 1440 | 0 | 0 / 0 |
| wallet-jupiter | 1440 | 33204 | 1440 / 1440 | 0 | 0 / 0 |
| wallet-binance | 1440 | 21370 | 1440 / 1440 | 0 | 0 / 0 |
| token-bonk | 1440 | 11628 | 1440 / 1440 | 0 | 0 / 0 |
| check | 1440 | 13113 | 1440 / 1440 | 0 | 0 / 0 |
| limits | 1440 | 4913 | 1440 / 1440 | 0 | 0 / 0 |
| home | 390 | 5325 | 390 / 390 | 0 | 0 / 0 |
| wallet-jupiter | 390 | 11701 | 390 / 390 | 0 | 0 / 0 |
| wallet-binance | 390 | 18520 | 390 / 390 | 0 | 0 / 0 |
| token-bonk | 390 | 8466 | 390 / 390 | 0 | 0 / 0 |
| check | 390 | 5283 | 390 / 390 | 0 | 0 / 0 |
| limits | 390 | 4859 | 390 / 390 | 0 | 0 / 0 |

Evidence the wallet reports finished (totals present in the saved text):
- wallet-binance: "24 of 25 positions are below firm ice." On screen $1,686,028,093; If you sold everything now $30,944,703; Missing $1,655,083,390 (98.2%). "Showing the 25 largest positions; 75 smaller ones were not quoted."
- wallet-jupiter: "6 of 11 positions are below firm ice." On screen $391,494,057; If you sold everything now $25,577; Missing $391,468,480 (99.99%).
- No error copy ("couldn't measure", "went wrong", "didn't come back", NaN, undefined) in any of the 12 text dumps.

## 2a. Search "bonk" (task-a.390.txt / task-a.1440.txt, task-a-search.*.png, task-a-landed.*.png) — PASS

One request: `/api/search?q=bonk` (debounced; no per-keystroke requests). Suggestions, identical at both widths:
1. Bonk Bonk · DezX… Listed on CoinGecko -> /t/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
2. Let's BONK LetsBONK · CDBd… Listed on CoinGecko -> /t/CDBdbNqmrLu1PcgjrFG52yxg71QnFhBZcUE6PSFdbonk
3. BonkAI BONKAI · hqYt… Listed on CoinGecko -> /t/hqYtLoxviwGENvogcJ5324YTbYqW5H9LHtmQu5Jbonk
4. Bonkyo Bonkyo · oha3… Listed on CoinGecko -> /t/oha3mwwm2tqWRouJ2KGUiz4Vz9FCRcPm1fApm87bonk
5. Bonk 2.0 BONK2.0 · 6yiD… Listed on CoinGecko -> /t/6yiDKPDbqWLGAEBkDvVg6UNrKsLsPVkLbA1TJo4KCdzP

Clicking the first landed on `http://localhost:3031/t/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` (exact match) at 390 and 1440. 0 console errors.

## 2b. "How much do you hold?" on BONK (task-b.390.txt / task-b.1440.txt, task-b-usd500.*.png, task-b-token5m.*.png, task-b-rapid.*.png) — PASS

$500 (Dollars mode), 390 (1440 returned the same figures):
> A $500 sale keeps 99.7% · $498.56 JUP
> $1.44 (0.3%) less than the CoinGecko price says it is worth. Live Jupiter quote, 05:54:01 UTC. Nothing was sold.
> Quote details: Sell 248,405,870 Bonk -> USDC (raw amount 24840587010873); Quote pays $498.56 USDC; At least $493.58 USDC after 1% slippage allowance; Price moved 0.04% (price impact); Via Scorch, JupLend AMM; Source lite-api.jup.ag/swap/v1/quote (through Thin Ice's /api/quote) · 2026-12-04T05:54:01.805Z

Toggle: yes, a two-option radio group "Dollars" / "Bonk". Switching keeps the typed value. 5000000 in Bonk mode:
> Selling 5,000,000 Bonk keeps 99.7% · $10.04 JUP
> Worth $10.06 at the CoinGecko price. $0.026 (0.3%) less than the CoinGecko price says it is worth. Live Jupiter quote, 05:54:03 UTC. Nothing was sold.
> Details: raw amount 500000000000; pays $10.04; at least $9.94; impact 0.01%; via Whirlpool, BisonFi.

Rapid typing (back in Dollars), three variants, both widths:
- Keystrokes 5,5,0,0 -> "500" 120 ms apart: exactly 1 `/api/quote` request (amountRaw=24840587010873, the $500 amount). Final: "A $500 sale keeps 99.7% · $498.56". Debounce works; 5 and 50 were never asked.
- fill 5 / 50 / 500 at 250 ms gaps: 0 new requests (same $500 amount already answered, reused). Final still the $500 result.
- Race test, fill 5 and 50 at 800 ms gaps (longer than the 700 ms debounce, so both quotes are really sent) then 500: 3 requests (raw 248405870109 = $5, 2484058701087 = $50, 24840587010873 = $500). After a further 3 s settle the box shows "A $500 sale keeps 99.7% · $498.56" (390) and "A $500 sale keeps 99.5% · $497.45" (1440, a fresh live quote). No stale $5/$50 result ever replaced it.
(The `rapidPass: false` flag in task-b.1440.txt is an over-strict test criterion that compared headlines across separate live quotes, 99.7% vs 99.5%; every final state was the $500 answer, so this is a pass.)
All /api/quote responses 200; 0 console errors.

## 2c. "Open in Phantom" without a wallet extension (task-c.*.txt, task-c-phantom.*.png)

- 1440, mouse pointer: button NOT shown. Row reads "No wallet app found in this browser. That's fine: paste an address, or try a coin or a public wallet below." Expected per hero-connect (only offered on a coarse pointer).
- 390, mouse pointer (plain narrow desktop window): NOT shown; same "No wallet app found" text. `(pointer: coarse)` = false.
- 390, phone emulation (isMobile + hasTouch, Android UA): SHOWN. Row text: "On a phone? Open this page in your wallet app to connect it, or just paste an address." + "Open in Phantom". Exact href:
  `https://phantom.app/ul/browse/http%3A%2F%2Flocalhost%3A3031%2F?ref=http%3A%2F%2Flocalhost%3A3031`
  decoded url = `http://localhost:3031/`, ref = `http://localhost:3031` (both URL-encoded, matching Phantom's browse deeplink format).
- Observation (not a failure): at 390x844 the "Open in Phantom" button sits at the very bottom of the first viewport (partly cut off) under the legend chips.

## 2d. Demo video (task-d.*.txt, task-d-demo.*.png) — PASS

- Link text "▶ Watch the 3-min demo (2:56)", href `#demo`. Click: scrollY 0 -> 1473 (390) / 0 -> 1010 (1440); location.hash `#demo`; #demo section top 24 px from viewport top (scroll-mt-6); video at 110-310 px (390) / 102-605 px (1440), fully in view.
- `<video preload="none" poster="/demo-poster.jpg" src="/demo.mp4">`, readyState 0.
- Poster: `200 /demo-poster.jpg`, decodes as 1280x720.
- /demo.mp4: 0 requests from page load through the click and 2 s after. Positive control: after calling play(), `206 /demo.mp4` appears, so the zero is real.

## 2e. Address help by keyboard (task-e.*.txt, task-e-help.*.png) — PASS

From the page with focus starting at the (autofocused) address input: Tab stops "Paste" -> "Check the ice" -> SUMMARY "Where do I find an address?" (3 Tabs). Focus ring visible (`:focus-visible` true, outline solid 2px rgb(23,85,127)). details.open false -> Enter -> true, help text shown (4 paragraphs: what an address is, it's public, exchanges have no address, no wallet needed). A second Enter closes it. Same at 390 and 1440.

## Minor observations (not failures)

- 390: the address input placeholder is clipped ("Paste an address, or type a c…") because the Paste button takes the right side.
- wallet-jupiter at 1440 took ~33 s to settle on first load (11.7 s at 390 on the next run), so the first visit is slow while server caches are cold.
