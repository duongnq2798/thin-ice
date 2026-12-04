import { describe, expect, it } from "vitest";
import { cleanUntrusted, mintTag, normalizeQuery, parseSearchHits, sharedSymbols } from "./search";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const WSOL = "So11111111111111111111111111111111111111112";
const COPY = "CopyBonkMint1111111111111111111111111111111";
const BONKAI = "hqYtLoxviwGENaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

const token = (address: string, name: string, symbol: string, coingecko_coin_id: string | null = null) => ({
  id: `solana_${address}`,
  type: "token",
  attributes: { address, name, symbol, decimals: 6, image_url: null, coingecko_coin_id },
});
const pool = (base: string, quote: string, reserve: string, network = "solana") => ({
  id: `${network}_pool${base.slice(0, 4)}${quote.slice(0, 4)}`,
  type: "pool",
  attributes: { name: "x / y", reserve_in_usd: reserve },
  relationships: {
    base_token: { data: { id: `${network}_${base}`, type: "token" } },
    quote_token: { data: { id: `${network}_${quote}`, type: "token" } },
  },
});

/** The shape of CoinGecko's /onchain/search/pools?include=base_token,quote_token response. */
const RESPONSE = {
  data: [
    pool(COPY, WSOL, "900000"),
    pool(BONK, USDC, "188459.2452"),
    pool(BONK, WSOL, "201382.9131"),
    pool(BONKAI, WSOL, "38253.3162"),
  ],
  included: [
    token(COPY, "Bonk", "BONK"),
    token(BONK, "Bonk", "Bonk", "bonk"),
    token(USDC, "USD Coin", "USDC", "usd-coin"),
    token(WSOL, "Wrapped SOL", "SOL", "wrapped-solana"),
    token(BONKAI, "BonkAI", "BONKAI", "let-s-bonk-ai"),
  ],
};

describe("normalizeQuery", () => {
  it("trims, collapses spaces and keeps 2 to 40 characters", () => {
    expect(normalizeQuery("  bonk  ")).toBe("bonk");
    expect(normalizeQuery("dog   wif hat")).toBe("dog wif hat");
    expect(normalizeQuery("b")).toBeNull();
    expect(normalizeQuery("   ")).toBeNull();
    expect(normalizeQuery("x".repeat(41))).toBeNull();
  });

  it("drops control and bidi characters", () => {
    expect(normalizeQuery("bo‮nk\u0000")).toBe("bonk");
  });

  it("lower-cases names so BONK, Bonk and bonk are one upstream call, but keeps a mint address as typed", () => {
    expect(normalizeQuery("BONK")).toBe("bonk");
    expect(normalizeQuery("Bonk")).toBe("bonk");
    expect(normalizeQuery("CDBdbNqmrLu1PcgjrFG52yxg71QnFhBZcUE6PSFd")).toBe("CDBdbNqmrLu1PcgjrFG52yxg71QnFhBZcUE6PSFd");
  });

  it("rejects queries with fewer than 2 letters or digits", () => {
    expect(normalizeQuery("$$")).toBeNull();
    expect(normalizeQuery("--")).toBeNull();
    expect(normalizeQuery("$a")).toBeNull();
    expect(normalizeQuery("$wif")).toBe("$wif");
  });
});

describe("sharedSymbols with hidden characters", () => {
  it("treats a symbol with a zero-width character as the same symbol a reader sees", () => {
    expect([...sharedSymbols([{ symbol: "BONK" }, { symbol: "BON​K" }])]).toEqual(["bonk"]);
    expect([...sharedSymbols([{ symbol: "BONK" }, { symbol: "‮BONK" }])]).toEqual(["bonk"]);
  });
});

describe("cleanUntrusted", () => {
  it("strips control, zero-width and bidi characters", () => {
    expect(cleanUntrusted("‮BO​NK\u0007 ")).toBe("BONK");
  });
});

describe("parseSearchHits", () => {
  it("keeps only Solana tokens whose name or symbol matches, deduped by mint", () => {
    const hits = parseSearchHits(RESPONSE, "bonk");
    expect(hits.map((h) => h.mint).sort()).toEqual([BONK, BONKAI, COPY].sort());
    // USDC and SOL are the other side of the pools, not what was asked for.
    expect(hits.find((h) => h.mint === USDC)).toBeUndefined();
  });

  it("puts coins listed on CoinGecko first, then exact matches, then the biggest pool", () => {
    const hits = parseSearchHits(RESPONSE, "bonk");
    expect(hits.map((h) => h.mint)).toEqual([BONK, BONKAI, COPY]);
    expect(hits[0]).toEqual({ mint: BONK, name: "Bonk", symbol: "Bonk", listed: true });
    expect(hits[2].listed).toBe(false);
  });

  it("matches across spaces and punctuation", () => {
    const res = { data: [pool(BONKAI, WSOL, "1")], included: [token(BONKAI, "dogwifhat", "$WIF", "dogwifcoin")] };
    expect(parseSearchHits(res, "dog wif hat").map((h) => h.mint)).toEqual([BONKAI]);
    expect(parseSearchHits(res, "wif").map((h) => h.mint)).toEqual([BONKAI]);
  });

  it("drops other networks and tokens without a valid mint address", () => {
    const res = {
      data: [pool(BONK, WSOL, "1", "eth"), pool("not-a-mint", WSOL, "1")],
      included: [
        { ...token(BONK, "Bonk", "Bonk"), id: `eth_${BONK}` },
        token("not-a-mint", "Bonk", "BONK"),
        token(WSOL, "Wrapped SOL", "SOL"),
      ],
    };
    expect(parseSearchHits(res, "bonk")).toEqual([]);
  });

  it("respects the limit and survives junk input", () => {
    expect(parseSearchHits(RESPONSE, "bonk", 1)).toHaveLength(1);
    expect(parseSearchHits(null, "bonk")).toEqual([]);
    expect(parseSearchHits({ data: "x" }, "bonk")).toEqual([]);
    expect(parseSearchHits({ data: [{}], included: [{}] }, "bonk")).toEqual([]);
  });
});

describe("sharedSymbols", () => {
  it("returns the symbols that more than one coin uses, ignoring case and spaces", () => {
    const s = sharedSymbols([
      { symbol: "PQC" },
      { symbol: "QI" },
      { symbol: " pqc" },
      { symbol: "BB84" },
    ]);
    expect([...s]).toEqual(["pqc"]);
    expect(s.has("qi")).toBe(false);
  });
});

describe("mintTag", () => {
  it("is the first four characters of the real mint", () => {
    expect(mintTag(BONK)).toBe("DezX");
  });
});
