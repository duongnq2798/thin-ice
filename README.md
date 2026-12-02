# Thin Ice

**What would your Solana wallet really sell for?**

Your wallet shows balance × last price. That's not what you'd get. Thin Ice prices every holding twice: the **market price from the CoinGecko API**, and a **live Jupiter quote** to sell your whole balance into USDC. The gap is your thin ice.

Each position is drawn as an ice sheet. Thickness = the share of the screen value you'd keep if you sold it all right now. Width = position size. Every number links to the API call it came from.

> Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (1–15 Dec 2026), **Consumer Apps** track. All code was written from 1 Dec 2026.

_Status: work in progress (2 Dec 2026). Screenshots, live URL and demo video will be added before submission._

## How CoinGecko API is used
| What you see | Endpoint |
|---|---|
| Holdings, already priced (with Analyst key) | `/onchain/wallets/{address}/balances?networks=solana` |
| Market price, liquidity, top pool for each token | `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |
| Mint / freeze authority, GT Score, holder concentration, creator holdings | `/onchain/networks/solana/tokens/{address}/info` |

Attribution: "Data by CoinGecko API" on every data screen and in the footer.

## How Solana is used
- Reads any wallet's SOL, SPL and Token-2022 balances (CoinGecko wallet balances, or Solana RPC `getTokenAccountsByOwner` as a fallback).
- Asks Jupiter, Solana's swap aggregator, for an executable quote to sell each position into USDC.
- _Planned:_ connect a wallet and step a position onto solid ground with a Jupiter swap **you sign** in your own wallet.

## Run it
```bash
pnpm install
cp .env.example .env.local   # add COINGECKO_API_KEY
pnpm dev                     # http://localhost:3000
pnpm test                    # unit tests
```
Without a key the app runs in a clearly labelled development mode on GeckoTerminal's keyless API.

## Honesty
- Ice states and flags are **Thin Ice estimates**, not CoinGecko fields, and the UI says so.
- Quotes are point-in-time; each shows when it was taken. See `/limits` in the app.
- Read-only: no signature is needed to build a report, and nothing is stored.
