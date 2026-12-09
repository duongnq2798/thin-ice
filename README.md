# Thin Ice

**What would your Solana wallet, or any Solana token, really sell for?**

Your wallet shows balance × last price. That's not what you'd get. Thin Ice prices every holding twice: the **market price from the CoinGecko API**, and a **live Jupiter quote** to sell your whole balance into USDC. The gap is your thin ice.

Each position is drawn as an ice sheet. Thickness = the share of the screen value you'd keep if you sold it all right now. Width = position size. Every number links to the API call it came from.

It also answers three follow-up questions:
- **Is my gain real?** From CoinGecko's wallet PnL, Thin Ice takes the average price this wallet paid for each coin in its swaps and compares two gains: on screen, and if you sold everything now at the Jupiter quote (one real wallet on 9 Dec 2026: "up $42,899 on screen; sold now, up $36,539: you keep 85% of the gain"). Coins mostly received by transfer have no known cost and are left out, and the page says so.
- **How much room do I have?** For your largest positions, Thin Ice quotes sales at several sizes and reports the largest single sale that still keeps 95% of its value ("Room to sell $29k at once"). Every size shown was actually quoted.
- **What if winter comes?** Toggle SOL −30% / −50%. Each token moves by its measured sensitivity to SOL over the last 30 days (from CoinGecko price history), and you see what the wallet would be worth, and what it would sell for.

Paste a **token** address instead and you get the ice under that token:
- **The depth ladder**: live quotes to sell $100, $1k, $10k, $100k and $1M of it into USDC, each drawn as an ice sheet that gets wider and thinner.
- **Clean exit**: the largest single sale that keeps 95%, bracketed by real quotes.
- **If the biggest wallet sold**: CoinGecko's top holders, each checked on chain (programs such as pools, vaults and locks are skipped, as are holders labelled LP, lock, vesting or burn). Jupiter then quotes selling the largest ordinary wallet's whole balance at once. It is a quote, not a prediction, and the page says so.
- Holder count over 30 days, safety facts, and the token's sensitivity to SOL.

**The ice right now**: the home page opens on a live sea of ice. The top 8 trending Solana tokens on CoinGecko float as floes: each floe's **thickness** is what one live Jupiter quote to sell $10k of it keeps, its **size** is the pool liquidity, and cracking floes break apart (open water has no floe at all). Switch to a **$100k sale** and watch which ones crack. Both views are real quotes, refreshed every 5 minutes. Motion only ever means a state (`src/lib/floe-motion.ts`): floes breathe while afloat (thinner ice rocks more), cracking floes tremble now and then, and on the switch a floe whose ice gets worse splits and drifts apart before its thinner self settles, one that goes to open water sinks; switching back reverses it. With reduced motion nothing moves and the final field shows at once. **Connect a wallet** right there and you land on your own report. Below, two public wallets to try, labelled with Solscan's public account labels (Jupiter Community Cold Wallet, Binance 3).

**Check the ice from a link (Solana Blink)**: Thin Ice is also a [Solana Action](https://solana.com/docs/advanced/actions). `/actions.json` maps `/check` and every shared `/w/…` and `/t/…` link to a read-only Action: press "Check my wallet" or paste any address, and the answer (screen value, sold-now value, what a $10k sale keeps, the biggest-wallet quote) comes back inline, with a button to the full report. It never returns a transaction. Dialect's Blink registry and dial.to have been offline since November 2026, so `/check` renders the Action itself by calling the same public `GET`/`POST` endpoints a Blink client uses.

**Share card**: every wallet and token page makes a 1200×630 card (also its `og:image`) with the same numbers, sources and time printed on it. One big number leads: for a wallet, the share of its screen value it would keep if everything sold at once, with on screen / real exit / missing beneath and, when CoinGecko's wallet PnL has costs, the gain on screen next to the gain after selling; for a token, the largest single sale that keeps 95%+, with the $1k and $100k rungs and the top wallet's whole-balance sale. A badge names the ice state (solid, firm, thin, cracking, open water), and the right half is an ice field drawn from the same quotes: one floe per position or ladder rung, its thickness the share kept, thin floes cracked, cracking ones broken into shards, open water as ripples. Wallets can add one **NFT sticker**, chosen only from NFTs the wallet holds in verified collections that CoinGecko lists (with the floor price), so airdropped spam never qualifies. Four colour themes (Snow, Polar night, Aurora, Ember), each contrast-tested; ice-state colours keep their meaning in all of them, and the theme travels with the shared link. NFT images are fetched and re-encoded on the server; the reader's browser never loads them from third-party hosts.

> Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (1–15 Dec 2026), **Consumer Apps** track. All code was written from 1 Dec 2026.

- **Live:** https://thin-ice-phi.vercel.app
- **Demo video (2 min 52 s, with voice-over):** https://youtu.be/U7Z5XW7CiQo (also on the site: https://thin-ice-phi.vercel.app/demo.mp4; a real recording of the live site with live data; voice: ElevenLabs "Eric", music: Eleven Music)

| | |
|---|---|
| ![Home: the live ice field, each floe one trending token and one live $10k quote](docs/screenshots/1-home.png) | ![The same field at a $100k sale: thin and cracking floes](docs/screenshots/2-live-field.png) |
| ![Wallet report: on screen vs what selling would really pay](docs/screenshots/3-wallet-report.png) | ![Token page: the depth ladder from $100 to $1M](docs/screenshots/4-token-ladder.png) |
| ![The Solana Action rendered on /check: JUP checked inline](docs/screenshots/5-blink.png) | ![Share card for BONK (Polar night theme): the largest sale that keeps 95%+, and the ice field drawn from the same quotes](docs/screenshots/6-share-card.png) |

## How CoinGecko API is used
| What you see | Endpoint |
|---|---|
| Holdings, already priced (with Analyst key) | `/onchain/wallets/{address}/balances?networks=solana` |
| Gain on screen vs after selling: the wallet's average swap buy price per token, and its realized PnL (with Analyst key) | `/onchain/wallets/{address}/pnl?networks=solana` |
| Market price, liquidity, top pool for each token | `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |
| Mint / freeze authority, GT Score, holder concentration, creator holdings | `/onchain/networks/solana/tokens/{address}/info` |
| Each token's 30-day price history (4-hour candles) for the winter scenario | `/onchain/networks/solana/tokens/{address}/ohlcv/hour?aggregate=4` |
| SOL's 30-day hourly price, the winter baseline | `/coins/solana/market_chart?vs_currency=usd&days=30` |
| Token page: top 10 holders (for the biggest-wallet quote) | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Token page: holder count over 30 days | `/onchain/networks/solana/tokens/{address}/holders_chart?days=30` |
| NFT stickers: Solana collections with floor prices and images | `/nfts/markets?asset_platform_id=solana` |
| Home page live ice field and the Blink's picture: trending Solana tokens | `/onchain/networks/solana/trending_pools?include=base_token` |

Attribution: "Data by CoinGecko API" on every data screen and in the footer.

## How Solana is used
- Reads any wallet's SOL, SPL and Token-2022 balances (CoinGecko wallet balances, or Solana RPC `getTokenAccountsByOwner` as a fallback).
- Tells wallets from tokens with `getAccountInfo` (a mint account opens the token page), classifies top holders with `getMultipleAccounts` (System-owned wallet vs program account), and reads Metaplex Token Metadata to find a wallet's verified-collection NFTs.
- Serves a **Solana Action** (`/actions.json`, `/api/actions/ice`, spec 2.4 headers and CORS) so any shared report link can unfold into a read-only "Check the ice" Blink.
- Asks Jupiter, Solana's swap aggregator, for an executable quote to sell each position into USDC, and for quotes at several sizes to measure headroom.
- **Step onto solid ground**: connect your wallet (any Wallet Standard wallet: Phantom, Solflare, Backpack…) on your own report, pick an amount (up to your headroom, 25%, 50%, all), see a live quote, then **hold** the button. The server asks Jupiter to build the swap for your wallet only (fee payer and sole signer checked), and **you approve it in your wallet**. The receipt is read back from the chain (`getTransaction`): tokens sold, USDC received, network fee, slot, time, explorer links. Thin Ice never holds keys or funds, and nothing is "done" until the network confirms it.

## Run it
```bash
pnpm install
cp .env.example .env.local   # add COINGECKO_API_KEY
pnpm dev                     # http://localhost:3000
pnpm test                    # unit tests
```

Public JSON endpoints: `/api/report?address=…` (wallet), `/api/token?mint=…` (token), `/api/card?address=…[&nft=…][&theme=…]` or `/api/card?mint=…[&theme=…]` (PNG card; theme = snow, night, aurora, ember).
Without a key the app runs in a clearly labelled development mode on GeckoTerminal's keyless API.

## Honesty
- Ice states, flags, headroom and the winter scenario are **Thin Ice estimates**, not CoinGecko fields, and the UI says so.
- Quotes are point-in-time; each shows when it was taken. See `/limits` in the app.
- Reports are read-only: no signature is needed to build one, and nothing is stored. Swaps happen only when you approve them in your own wallet.
