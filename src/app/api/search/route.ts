import type { NextRequest } from "next/server";
import { searchSolanaPools, SourceLog } from "@/lib/coingecko";
import { normalizeQuery, parseSearchHits } from "@/lib/search";

/**
 * GET /api/search?q=bonk → Solana tokens whose name or symbol matches, from CoinGecko's on-chain search.
 * Runs on the server so the API key never reaches the browser. Read-only; results cached 10 minutes.
 */
/**
 * A small per-IP budget, so a script cannot spend the shared, monthly-capped CoinGecko key through this public
 * endpoint: 20 searches a minute per address (typing a name with the 400 ms pause uses one or two). In memory, per
 * server instance; repeated queries are also answered from the cache and the CDN.
 */
const BUDGET = 20;
const WINDOW_MS = 60_000;
const buckets = new Map<string, { tokens: number; at: number }>();

function allow(ip: string, now = Date.now()): boolean {
  if (buckets.size > 5_000) buckets.clear();
  const b = buckets.get(ip) ?? { tokens: BUDGET, at: now };
  b.tokens = Math.min(BUDGET, b.tokens + ((now - b.at) / WINDOW_MS) * BUDGET);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(ip, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(ip, b);
  return true;
}

export async function GET(req: NextRequest) {
  const q = normalizeQuery(req.nextUrl.searchParams.get("q") ?? "");
  if (!q) return Response.json({ hits: [], error: "invalid-query" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  if (!allow(ip)) {
    return Response.json({ hits: [], error: "rate-limited" }, { status: 429, headers: { "retry-after": "30" } });
  }
  const log = new SourceLog();
  try {
    const raw = await searchSolanaPools(q, log);
    return Response.json(
      { query: q, hits: parseSearchHits(raw, q), source: log.sources[0] ?? null },
      { headers: { "cache-control": "public, max-age=60, s-maxage=600, stale-while-revalidate=3600" } },
    );
  } catch (e) {
    console.error("search failed", e instanceof Error ? e.message : e);
    return Response.json({ hits: [], error: "upstream" }, { status: 502 });
  }
}
