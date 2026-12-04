import { describe, expect, it } from "vitest";
import { HEADROOM_CAP_USD, HEADROOM_FLOOR_USD, HEADROOM_MAX_QUOTES, HEADROOM_POSITIONS } from "./headroom";
import { MAX_QUOTED, STABLECOIN_MINTS } from "./ice";
import { BIGGER_SALE_ANCHOR, LIMITS_ITEMS, STABLECOIN_SYMBOLS } from "./limits";

const text = LIMITS_ITEMS.map((i) => `${i.title} ${i.body}`).join("\n");
const item = (title: string) => LIMITS_ITEMS.find((i) => i.title === title);

describe("/limits copy", () => {
  it("names every stablecoin in STABLECOIN_MINTS, and only those", () => {
    expect(Object.keys(STABLECOIN_SYMBOLS).sort()).toEqual([...STABLECOIN_MINTS].sort());
    for (const sym of Object.values(STABLECOIN_SYMBOLS)) expect(text).toContain(sym);
  });

  it("interpolates the headroom and wallet-size constants instead of hard-coding them", () => {
    const headroom = item("How headroom is measured")!.body;
    expect(headroom).toContain(`For the ${HEADROOM_POSITIONS} largest positions`);
    expect(headroom).toContain(`up to ${HEADROOM_MAX_QUOTES} more sizes`);
    expect(headroom).toContain(`$${HEADROOM_CAP_USD / 1_000_000}.0M`);
    expect(headroom).toContain(`down to $${HEADROOM_FLOOR_USD}`);
    expect(item("What we skip")!.body).toContain(`their ${MAX_QUOTED} largest positions`);
  });

  it("quotes the exact headroom phrase the report shows above the cap", () => {
    expect(item("How headroom is measured")!.body).toContain('"at least $1.0M (we stop measuring above that)"');
    expect(text).not.toMatch(/report says "over"/);
  });

  it("drops the old promises the spec ruled out", () => {
    expect(text).not.toMatch(/We stop measuring at/);
    expect(text).toContain("Thin Ice can't see whether");
    expect(text).not.toMatch(/counted but not quoted/);
    expect(text).toContain("left out of the totals and not quoted");
  });

  it("gives the 'bigger sale can pay less' entry a stable anchor the report links to", () => {
    const entry = item("Why a bigger sale can pay less");
    expect(entry?.id).toBe(BIGGER_SALE_ANCHOR);
    expect(BIGGER_SALE_ANCHOR).toBe("bigger-sale-pays-less");
    expect(LIMITS_ITEMS.filter((i) => i.id).map((i) => i.id)).toEqual([...new Set(LIMITS_ITEMS.filter((i) => i.id).map((i) => i.id))]);
  });
});
