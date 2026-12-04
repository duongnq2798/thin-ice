/**
 * Finding a coin by name. Pure helpers only (no network): the API route fetches CoinGecko's on-chain pool
 * search and hands the JSON here. Names and symbols are untrusted (anyone can name a token "Bonk").
 */

export interface SearchHit {
  mint: string;
  /** Untrusted */
  name: string;
  /** Untrusted */
  symbol: string;
  /** CoinGecko lists this token in its main coin database (`coingecko_coin_id` is set). */
  listed: boolean;
}

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g;

/** Untrusted text as a reader sees it: control, zero-width and bidi characters removed, trimmed. */
export function cleanUntrusted(s: string | null | undefined): string {
  return (s ?? "").replace(CONTROL_RE, "").trim();
}

/**
 * A search box value made safe to send: 2 to 40 visible characters with at least 2 letters or digits, single-spaced,
 * lower-cased (CoinGecko's search ignores case, so "BONK" and "bonk" share one cache entry). A mint address is kept
 * as typed, because base58 is case-sensitive. Null when it isn't one.
 */
export function normalizeQuery(raw: string): string | null {
  const q = raw.replace(CONTROL_RE, "").replace(/\s+/g, " ").trim();
  if (q.length < 2 || q.length > 40 || compact(q).length < 2) return null;
  return MINT_RE.test(q) ? q : q.toLowerCase();
}

/** Lower case, letters and digits only, so "dog wif hat" finds "dogwifhat" and "$WIF". */
function compact(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown) => (typeof v === "string" ? v : "");

interface Candidate extends SearchHit {
  exact: boolean;
  reserve: number;
  order: number;
}

/**
 * Turns CoinGecko's /onchain/search/pools response (with base_token and quote_token included) into the Solana
 * tokens whose name or symbol matches the query. Order: listed on CoinGecko first, then exact matches, then the
 * token with the most money in a single pool from these results. No number from here is shown, only the order.
 */
export function parseSearchHits(json: unknown, query: string, limit = 6): SearchHit[] {
  if (!isObj(json) || !Array.isArray(json.data) || !Array.isArray(json.included)) return [];
  const q = compact(query);
  if (!q) return [];

  const tokens = new Map<string, { address: string; name: string; symbol: string; listed: boolean }>();
  for (const t of json.included) {
    if (!isObj(t) || t.type !== "token" || !isObj(t.attributes)) continue;
    const id = str(t.id);
    const a = t.attributes;
    const address = str(a.address);
    if (!id.startsWith("solana_") || !MINT_RE.test(address)) continue;
    tokens.set(id, { address, name: str(a.name), symbol: str(a.symbol), listed: str(a.coingecko_coin_id) !== "" });
  }

  const found = new Map<string, Candidate>();
  json.data.forEach((p, order) => {
    if (!isObj(p) || !isObj(p.relationships)) return;
    const rel = p.relationships;
    const reserve = Number(isObj(p.attributes) ? p.attributes.reserve_in_usd : NaN);
    for (const side of [rel.base_token, rel.quote_token]) {
      const id = isObj(side) && isObj(side.data) ? str(side.data.id) : "";
      const t = tokens.get(id);
      if (!t) continue;
      const name = compact(t.name);
      const symbol = compact(t.symbol);
      if (!name.includes(q) && !symbol.includes(q) && t.address !== query.trim()) continue;
      const prev = found.get(t.address);
      const r = Number.isFinite(reserve) ? reserve : 0;
      if (prev) {
        prev.reserve = Math.max(prev.reserve, r);
        continue;
      }
      found.set(t.address, {
        mint: t.address,
        name: t.name,
        symbol: t.symbol,
        listed: t.listed,
        exact: name === q || symbol === q,
        reserve: r,
        order,
      });
    }
  });

  return [...found.values()]
    .sort((a, b) => Number(b.listed) - Number(a.listed) || Number(b.exact) - Number(a.exact) || b.reserve - a.reserve || a.order - b.order)
    .slice(0, limit)
    .map(({ mint, name, symbol, listed }) => ({ mint, name, symbol, listed }));
}

/**
 * How two symbols are compared: "PQC", " pqc" and "PQ​C" (a hidden zero-width character) are the same symbol to a
 * reader, so they are the same here too. Uses the same cleaning as the page shows, plus NFKC for look-alike forms.
 */
export const symbolKey = (symbol: string) => cleanUntrusted(symbol).normalize("NFKC").toLowerCase();

/** The symbols more than one coin in this list uses (as symbolKey values). */
export function sharedSymbols(items: ReadonlyArray<{ symbol: string }>): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { symbol } of items) {
    const k = symbolKey(symbol);
    if (seen.has(k)) shared.add(k);
    seen.add(k);
  }
  return shared;
}

/** The first four characters of a coin's mint: enough to tell two coins with one symbol apart. */
export const mintTag = (mint: string) => mint.slice(0, 4);
