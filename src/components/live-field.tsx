import Link from "next/link";
import { connection } from "next/server";
import { pct, usd } from "@/lib/format";
import { liveField, FIELD_TOKENS } from "@/lib/hero";
import { ICE_COPY } from "@/lib/ice";
import { IceSlab, STATE_COLOR } from "./ice-slab";
import { Untrusted } from "./untrusted";

const keepText = (r: number | null) => (r === null ? "not measured" : r < 0.001 ? "keeps under 0.1%" : `keeps ${pct(Math.min(r, 1), r >= 0.995 ? 0 : 1)}`);

/** The home page's live proof: trending Solana tokens, each drawn from one real $10k sell quote. */
export async function LiveField() {
  await connection(); // live: rendered per request (data cached 5 minutes on the server)
  let field: Awaited<ReturnType<typeof liveField>>;
  try {
    field = await liveField();
  } catch {
    return (
      <p className="rounded-card border border-dashed border-line-strong p-6 text-small text-muted">
        The live field couldn&apos;t load right now: CoinGecko or Jupiter may be busy. Paste an address above, it still works.
      </p>
    );
  }
  if (field.slabs.length === 0) return null;
  const time = field.generatedAt.slice(11, 16);
  return (
    <div>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field.slabs.map((s, i) => (
          <li key={s.mint} className="floe-in" style={{ animationDelay: `${i * 50}ms` }}>
            <Link
              href={`/t/${s.mint}`}
              className="block rounded-card border border-line bg-surface p-3 hover:border-accent focus-visible:border-accent"
              aria-label={`${s.symbol}: a $10k sale ${keepText(s.ratio)}, ${ICE_COPY[s.state].label}. Open the token page.`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <Untrusted text={s.symbol} max={10} className="text-small font-semibold text-ink" />
                <span className="ledger text-caption" style={{ color: STATE_COLOR[s.state] }}>
                  {ICE_COPY[s.state].glyph} {ICE_COPY[s.state].label}
                </span>
              </span>
              <IceSlab state={s.state} ratio={s.ratio} seed={s.mint} className="mt-1 h-10 w-full" />
              <span className="ledger block text-small text-ink">{keepText(s.ratio)}</span>
              <span className="block text-caption text-muted">
                {s.liquidityUsd !== null ? `${usd(s.liquidityUsd, { compact: true })} liquidity` : "liquidity n/a"}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="ledger mt-3 text-caption text-muted">
        Top {Math.min(FIELD_TOKENS, field.slabs.length)} trending Solana tokens on CoinGecko (24 h) · one live Jupiter quote each to sell{" "}
        {usd(field.saleUsd, { compact: true })} into USDC · {time} UTC, refreshed every 5 minutes · not a recommendation
      </p>
    </div>
  );
}

export function LiveFieldSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Quoting trending tokens…
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">
        {Array.from({ length: FIELD_TOKENS }, (_, i) => (
          <div key={i} className="skeleton h-[7.5rem] rounded-card" />
        ))}
      </div>
      <p className="mt-3 h-4" />
    </div>
  );
}
