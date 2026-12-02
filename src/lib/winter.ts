/**
 * Winter scenario: "if SOL fell X%, what would this wallet be worth, and what could you sell it for?"
 *
 * Each token's sensitivity to SOL (beta) is measured from CoinGecko price history:
 * 4-hour token candles (onchain OHLCV) against hourly SOL prices (coins/solana/market_chart),
 * over the last 30 days. This is a Thin Ice estimate, not a forecast.
 */

export const WINTER_SHOCKS = [0.3, 0.5] as const;
export const BETA_MIN_SAMPLES = 12;
export const BETA_CAP = 3;
const CANDLE_SECONDS = 4 * 3600;

export type BetaSource = "measured" | "assumed" | "stablecoin" | "sol";

export interface Beta {
  /** Value used in the scenario: clamped to [0, BETA_CAP]. */
  value: number;
  /** Unclamped regression slope, when measured. */
  raw: number | null;
  source: BetaSource;
  samples: number;
  sourceId: string | null;
}

/** OHLCV row as CoinGecko returns it: [openTimeSec, open, high, low, close, volume]. */
export type Candle = [number, number, number, number, number, number];
/** market_chart row: [timeMs, price] */
export type PricePoint = [number, number];

/** Nearest SOL price within `toleranceSec` of `tSec`. `sol` must be sorted ascending by time. */
export function priceAt(sol: PricePoint[], tSec: number, toleranceSec = 3600): number | null {
  const t = tSec * 1000;
  let lo = 0;
  let hi = sol.length - 1;
  if (hi < 0) return null;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sol[mid][0] < t) lo = mid + 1;
    else hi = mid;
  }
  let best = lo;
  if (lo > 0 && Math.abs(sol[lo - 1][0] - t) < Math.abs(sol[lo][0] - t)) best = lo - 1;
  return Math.abs(sol[best][0] - t) <= toleranceSec * 1000 && sol[best][1] > 0 ? sol[best][1] : null;
}

/**
 * Slope of token log-returns on SOL log-returns, using only adjacent 4-hour candles
 * (gaps with no trades are skipped, not interpolated).
 */
export function betaFromSeries(candles: Candle[], sol: PricePoint[]): { raw: number | null; samples: number } {
  const rows = [...candles].filter((c) => c[4] > 0).sort((a, b) => a[0] - b[0]);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] - rows[i - 1][0] !== CANDLE_SECONDS) continue;
    const s0 = priceAt(sol, rows[i - 1][0] + CANDLE_SECONDS);
    const s1 = priceAt(sol, rows[i][0] + CANDLE_SECONDS);
    if (s0 === null || s1 === null) continue;
    xs.push(Math.log(s1 / s0));
    ys.push(Math.log(rows[i][4] / rows[i - 1][4]));
  }
  const n = xs.length;
  if (n < BETA_MIN_SAMPLES) return { raw: null, samples: n };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varx = 0;
  for (let i = 0; i < n; i++) {
    cov += (xs[i] - mx) * (ys[i] - my);
    varx += (xs[i] - mx) ** 2;
  }
  if (varx === 0) return { raw: null, samples: n };
  return { raw: cov / varx, samples: n };
}

export function clampBeta(raw: number): number {
  return Math.min(BETA_CAP, Math.max(0, raw));
}

/** Price move for a SOL move of -shock (e.g. shock 0.3 → SOL −30%). Never below −100%. */
export function scenarioMove(beta: number, shock: number): number {
  return Math.max(-1, -beta * shock);
}

export interface WinterInput {
  marketValueUsd: number | null;
  exitRatio: number | null;
  beta: Beta | null;
}

/** Screen value and sell-everything value after the shock. Assumes today's exit ratio holds. */
export function winterTotals(holdings: WinterInput[], shock: number) {
  let screen = 0;
  let exit = 0;
  for (const h of holdings) {
    if (h.marketValueUsd === null) continue;
    const beta = h.beta?.value ?? 1;
    const v = h.marketValueUsd * (1 + scenarioMove(beta, shock));
    screen += v;
    // Same basis as today's total: a quote can beat the market price slightly, so no upper clamp.
    exit += v * Math.max(0, h.exitRatio ?? 0);
  }
  return { screen, exit };
}
