export function usd(n: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const abs = Math.abs(n);
  if (opts.compact && abs >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1)}B`;
  if (opts.compact && abs >= 100 && abs < 10_000) return `$${Math.round(n).toLocaleString("en-US")}`;
  if (opts.compact && abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (opts.compact && abs >= 10_000) return `$${(n / 1_000).toFixed(0)}k`;
  if (abs >= 1) return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: abs >= 1000 ? 0 : 2 });
  if (abs === 0) return "$0";
  return `$${n.toPrecision(2)}`;
}

export function price(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  if (n >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  return `$${n.toPrecision(3)}`;
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  return `${(n * 100).toFixed(digits)}%`;
}

/**
 * Share of the screen value a sale gets back, for exit ratios (quote out ÷ CoinGecko value, e.g. `exit.ratio`).
 * Returns the percentage only; callers add the verb ("keeps …", "you keep …").
 * Contract:
 * - "100%" only from 99.95% up to 100.5%; below that always one decimal ("99.6%", "47.1%").
 * - A positive ratio under 0.1% is "under 0.1%", never "0.0%"; exactly 0 (no route) is "0%".
 * - Above 100.5% the quote paid more than the screen price, and says so: "100% (+6.6% above screen price)".
 * - null / undefined / NaN is "n/a".
 */
export function keepText(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "n/a";
  if (ratio <= 0) return "0%";
  if (ratio < 0.001) return "under 0.1%";
  if (ratio > 1.005) return `100% (+${((ratio - 1) * 100).toFixed(1)}% above screen price)`;
  if (ratio >= 0.9995) return "100%";
  return `${(ratio * 100).toFixed(1)}%`;
}

/**
 * Share of the screen value missing if sold all at once (e.g. `totals.haircutPct`, a fraction 0..1).
 * Contract:
 * - Never "100%" while any money comes back: decimals are added until it reads under 100 ("99.99%").
 * - Never "0.0%" while something is missing: "under 0.1%". Exactly 1 is "100%", 0 or less is "0%".
 * - Otherwise one decimal ("98.1%"). null / undefined / NaN is "n/a".
 */
export function missingText(fraction: number | null | undefined): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return "n/a";
  if (fraction <= 0) return "0%";
  if (fraction >= 1) return "100%";
  const p = fraction * 100;
  if (p < 0.05) return "under 0.1%";
  for (let digits = 1; digits <= 8; digits++) {
    const s = p.toFixed(digits);
    if (Number(s) < 100) return `${s}%`;
  }
  return "over 99.99999999%";
}

/** Token amount short enough for a one-line label: "9.3M", "1.7B", "880,149", "1.5". */
export function amountCompact(n: number): string {
  const round = (v: number) => Number(v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2));
  // Largest unit first; a value that rounds up to 1000 of one unit moves to the next ("1B", never "1000M").
  const units: Array<[number, string]> = [
    [1e15, "Q"],
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
  ];
  for (let i = 0; i < units.length; i++) {
    const [size, unit] = units[i];
    if (n < size && !(n >= 999_999.5 && size === 1e6)) continue;
    const v = round(n / size);
    if (v >= 1000 && i > 0) {
      const [bigger, biggerUnit] = units[i - 1];
      return `${round(n / bigger)}${biggerUnit}`;
    }
    return `${v}${unit}`;
  }
  if (n >= 1e3) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return amount(n);
}

export function amount(n: number): string {
  if (n >= 1_000_000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 3 });
  return n.toPrecision(4);
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

/** Addresses shown in full, grouped by 4, so two can be compared row by row. */
export function groupAddress(a: string): string[] {
  return a.match(/.{1,4}/g) ?? [a];
}

/** A gain or loss with its sign spelled out: "+$1,200", "−$45.10", "$0". Same rounding as usd(). */
export function signedUsd(n: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const s = usd(Math.abs(n), opts);
  if (s === "$0" || s === "$0.00") return "$0";
  return `${n > 0 ? "+" : "−"}${s}`;
}
