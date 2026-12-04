/**
 * Headroom: the largest sale (in USD at the CoinGecko market price) that still keeps at least
 * `target` of its screen value, found with real Jupiter quotes. Every number it reports is a
 * size we actually quoted; the answer is a bracket [okUsd, failUsd], never an extrapolation.
 */

export const HEADROOM_TARGET = 0.95;
export const HEADROOM_CAP_USD = 1_000_000;
export const HEADROOM_FLOOR_USD = 10;
/** How many of the largest positions get a headroom search, and how many extra quotes each may use. */
export const HEADROOM_POSITIONS = 4;
export const HEADROOM_MAX_QUOTES = 5;

export interface Probe {
  sizeUsd: number;
  /** outUsd / sizeUsd, or null when the quote failed */
  ratio: number | null;
}

export interface HeadroomResult {
  target: number;
  /** Largest quoted size that kept >= target. Null when even the smallest probe lost more. */
  okUsd: number | null;
  /** Smallest quoted size that kept < target. Null when the cap still passed. */
  failUsd: number | null;
  /** True when the cap passed: "more than $1M". */
  capped: boolean;
  probes: Probe[];
}

interface SearchOptions {
  target?: number;
  capUsd?: number;
  floorUsd?: number;
  /** Extra quotes allowed beyond the probes already known. */
  budget?: number;
}

/**
 * Bisects in log space between the best known passing size and the smallest failing one.
 * `known` are probes already taken (e.g. the full-balance and 10% quotes from the report).
 */
export async function searchHeadroom(
  known: Probe[],
  quoteAt: (sizeUsd: number) => Promise<number | null>,
  opts: SearchOptions = {},
): Promise<HeadroomResult> {
  const target = opts.target ?? HEADROOM_TARGET;
  const cap = opts.capUsd ?? HEADROOM_CAP_USD;
  const floor = opts.floorUsd ?? HEADROOM_FLOOR_USD;
  let budget = opts.budget ?? HEADROOM_MAX_QUOTES;
  const probes: Probe[] = known.filter((p) => p.sizeUsd > 0);

  const bounds = () => {
    const measured = probes.filter((p) => p.ratio !== null) as Array<{ sizeUsd: number; ratio: number }>;
    const fails = measured.filter((p) => p.ratio < target).map((p) => p.sizeUsd);
    const fail = fails.length ? Math.min(...fails) : null;
    // A pass above a fail is noise between quotes; trust the fail (conservative).
    const oks = measured.filter((p) => p.ratio >= target && (fail === null || p.sizeUsd < fail)).map((p) => p.sizeUsd);
    const ok = oks.length ? Math.max(...oks) : null;
    return { ok, fail };
  };

  const take = async (size: number) => {
    budget--;
    probes.push({ sizeUsd: size, ratio: await quoteAt(size) });
  };

  let { ok, fail } = bounds();

  // Already proven beyond the cap: nothing to search.
  if (fail === null && ok !== null && ok >= cap) return finish(target, probes, ok, null, true);

  // Open the bracket upward: 10× the best pass first (cheap and usually decisive), then the cap.
  if (fail === null && ok !== null && budget > 0 && ok * 10 < cap) {
    await take(ok * 10);
    ({ ok, fail } = bounds());
  }
  if (fail === null && budget > 0) {
    await take(cap);
    ({ ok, fail } = bounds());
    if (fail === null) return finish(target, probes, ok, null, probes.at(-1)?.ratio !== null);
  }
  // No pass yet → try the floor.
  if (ok === null && budget > 0 && (fail === null || fail > floor)) {
    await take(floor);
    ({ ok, fail } = bounds());
    if (ok === null) return finish(target, probes, null, fail, false);
  }

  // Narrow it: geometric midpoint.
  while (budget > 0 && ok !== null && fail !== null && fail / ok > 1.5) {
    await take(Math.sqrt(ok * fail));
    ({ ok, fail } = bounds());
  }
  return finish(target, probes, ok, fail, false);
}

function finish(target: number, probes: Probe[], okUsd: number | null, failUsd: number | null, capped: boolean): HeadroomResult {
  return { target, okUsd, failUsd, capped, probes: [...probes].sort((a, b) => a.sizeUsd - b.sizeUsd) };
}

/** Raw token amount worth `sizeUsd` when `balanceRaw` is worth `balanceUsd`. */
export function rawForUsd(balanceRaw: string, balanceUsd: number, sizeUsd: number): string {
  if (balanceUsd <= 0) return "0";
  // Both dollar amounts in micro-dollars, so the fraction keeps its precision for any holding size: a $10 probe of a
  // $396.7M holding quotes $10, not 1e-6 of the holding ($397) as a fixed-scale fraction would.
  const num = BigInt(Math.round(sizeUsd * 1e6));
  const den = BigInt(Math.round(balanceUsd * 1e6));
  if (den <= BigInt(0)) return "0";
  return ((BigInt(balanceRaw) * num) / den).toString();
}

/**
 * When Jupiter quoted a sale smaller than the whole holding at a higher payout than the whole amount, returns that
 * quote (size and the USDC it paid: sizeUsd × ratio, exactly what Jupiter returned). Null otherwise.
 * Only looked at when the whole sale kept less than HEADROOM_TARGET, only probes strictly smaller than the holding,
 * and only when the smaller sale paid more than 5% above the whole-amount quote. Observation, not a model.
 */
export function smallerSaleBeatsWhole(
  probes: Probe[],
  positionUsd: number,
  whole: { ratio: number | null; outUsd: number | null },
): { sizeUsd: number; outUsd: number } | null {
  if (whole.ratio === null || whole.outUsd === null || whole.ratio >= HEADROOM_TARGET) return null;
  let best: { sizeUsd: number; outUsd: number } | null = null;
  for (const p of probes) {
    if (p.ratio === null || !(p.sizeUsd < positionUsd)) continue;
    const outUsd = p.sizeUsd * p.ratio;
    if (!best || outUsd > best.outUsd) best = { sizeUsd: p.sizeUsd, outUsd };
  }
  return best && best.outUsd > whole.outUsd * 1.05 ? best : null;
}

/** Plain-language headroom, for a position worth `positionUsd`. Formatting of dollars is left to the caller. */
export function headroomSummary(
  h: Pick<HeadroomResult, "okUsd" | "failUsd" | "capped">,
  positionUsd: number,
): { kind: "beyond-cap" | "room" | "partial" | "none"; okUsd: number | null; multiple: number | null } {
  if (h.okUsd === null) return { kind: "none", okUsd: null, multiple: null };
  if (h.capped) return { kind: "beyond-cap", okUsd: h.okUsd, multiple: positionUsd > 0 ? h.okUsd / positionUsd : null };
  if (h.okUsd >= positionUsd) return { kind: "room", okUsd: h.okUsd, multiple: positionUsd > 0 ? h.okUsd / positionUsd : null };
  return { kind: "partial", okUsd: h.okUsd, multiple: positionUsd > 0 ? h.okUsd / positionUsd : null };
}
