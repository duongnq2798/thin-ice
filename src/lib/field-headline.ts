import type { IceState } from "./types";

/**
 * The home page's live ice-field headline, from the slabs' states only. Thin, cracking and open water keep less than
 * 85% (lose more than 15%); firm and solid keep 85% or more (lose 15% or less). A coin Jupiter found no route for
 * (open water, outUsd 0) is said as such, not as a percentage it never returned. Never claims anything about
 * "every coin quoted" when no coin got a quote.
 */
export function fieldHeadline(slabs: ReadonlyArray<{ state: IceState; outUsd: number | null }>, size: string): string {
  const n = slabs.length;
  const count = (s: IceState) => slabs.filter((x) => x.state === s).length;
  const noRoute = slabs.filter((s) => s.state === "open-water" && s.outUsd === 0).length;
  const weak = count("thin") + count("cracking") + count("open-water") - noRoute;
  const broken = count("cracking") + count("open-water") - noRoute;
  const unpriced = count("unpriced");
  const quoted = n - noRoute - unpriced;
  const tail = [
    broken > 0 ? `${broken} would lose more than half` : null,
    noRoute > 0 ? `${noRoute} had no sell route at all` : null,
    unpriced > 0 ? `${unpriced} couldn't be checked right now` : null,
  ].filter(Boolean);
  const lead =
    quoted === 0
      ? `Right now, none of the top ${n} coins trending on CoinGecko got a sell quote for a single ${size} sale`
      : weak > 0
        ? `Right now, ${weak} of the top ${n} coins trending on CoinGecko would lose more than 15% on a single ${size} sale`
        : noRoute + unpriced === 0
          ? `Right now, each of the top ${n} coins trending on CoinGecko would lose 15% or less on a single ${size} sale`
          : `Right now, every coin quoted among the top ${n} trending on CoinGecko would lose 15% or less on a single ${size} sale`;
  return `${lead}${tail.length ? `; ${tail.join("; ")}` : ""}.`;
}
