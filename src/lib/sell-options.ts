import { usd } from "./format";
import { rawForUsd } from "./headroom";

/** Left behind when selling native SOL, so the wallet can still pay fees and rent. */
export const SOL_RESERVE_LAMPORTS = BigInt(10_000_000);

export interface SellInput {
  amountRaw: string;
  marketValueUsd: number;
  isNativeSol: boolean;
  headroomOkUsd: number | null;
  headroomCapped: boolean;
}

export interface SellOption {
  id: string;
  label: string;
  shortLabel: string;
  amountRaw: string;
  valueUsd: number;
}

/** The amounts offered for "step onto solid ground": headroom (when it is below the position), 25%, 50%, all. */
export function buildSellOptions(p: SellInput): SellOption[] {
  let sellable = BigInt(p.amountRaw);
  if (p.isNativeSol) sellable = sellable > SOL_RESERVE_LAMPORTS * BigInt(2) ? sellable - SOL_RESERVE_LAMPORTS : BigInt(0);
  if (sellable <= BigInt(0)) return [];
  const valueOf = (raw: bigint) => (Number(raw) / Number(BigInt(p.amountRaw))) * p.marketValueUsd;
  const frac = (n: number) => (sellable * BigInt(n)) / BigInt(100);
  const out: SellOption[] = [];
  if (p.headroomOkUsd !== null && !p.headroomCapped && p.headroomOkUsd < p.marketValueUsd * 0.98) {
    const raw = BigInt(rawForUsd(p.amountRaw, p.marketValueUsd, p.headroomOkUsd));
    if (raw > BigInt(0) && raw <= sellable) {
      out.push({
        id: "headroom",
        label: `Up to headroom · ${usd(p.headroomOkUsd, { compact: true })}`,
        shortLabel: `${usd(p.headroomOkUsd, { compact: true })} (headroom)`,
        amountRaw: raw.toString(),
        valueUsd: valueOf(raw),
      });
    }
  }
  for (const n of [25, 50]) {
    const raw = frac(n);
    if (raw > BigInt(0)) out.push({ id: `p${n}`, label: `${n}%`, shortLabel: `${n}%`, amountRaw: raw.toString(), valueUsd: valueOf(raw) });
  }
  out.push({
    id: "all",
    label: p.isNativeSol ? "All but 0.01 SOL" : "All of it",
    shortLabel: p.isNativeSol ? "all but 0.01 SOL" : "all of it",
    amountRaw: sellable.toString(),
    valueUsd: valueOf(sellable),
  });
  return out;
}

