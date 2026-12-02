import { describe, expect, it } from "vitest";
import { buildSellOptions, SOL_RESERVE_LAMPORTS } from "./sell-options";

const base = { marketValueUsd: 1_000, isNativeSol: false, headroomOkUsd: null, headroomCapped: false };

describe("buildSellOptions", () => {
  it("offers 25%, 50% and all for a plain token", () => {
    const o = buildSellOptions({ ...base, amountRaw: "1000000" });
    expect(o.map((x) => x.id)).toEqual(["p25", "p50", "all"]);
    expect(o[0].amountRaw).toBe("250000");
    expect(o[2].amountRaw).toBe("1000000");
    expect(o[1].valueUsd).toBeCloseTo(500);
  });

  it("puts headroom first when it is below the position", () => {
    const o = buildSellOptions({ ...base, amountRaw: "1000000", headroomOkUsd: 300 });
    expect(o[0].id).toBe("headroom");
    expect(o[0].amountRaw).toBe("300000");
  });

  it("skips headroom when it covers the whole position or was capped", () => {
    expect(buildSellOptions({ ...base, amountRaw: "1000000", headroomOkUsd: 5_000 })[0].id).toBe("p25");
    expect(buildSellOptions({ ...base, amountRaw: "1000000", headroomOkUsd: 300, headroomCapped: true })[0].id).toBe("p25");
  });

  it("never sells the SOL needed for fees", () => {
    const raw = (BigInt(1_000_000_000)).toString(); // 1 SOL
    const o = buildSellOptions({ ...base, amountRaw: raw, isNativeSol: true });
    const all = o.find((x) => x.id === "all")!;
    expect(BigInt(all.amountRaw)).toBe(BigInt(raw) - SOL_RESERVE_LAMPORTS);
    expect(all.label).toBe("All but 0.01 SOL");
  });

  it("offers nothing for SOL dust", () => {
    expect(buildSellOptions({ ...base, amountRaw: "15000000", isNativeSol: true })).toEqual([]);
  });
});
