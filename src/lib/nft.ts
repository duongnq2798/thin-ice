import "server-only";
import { PublicKey } from "@solana/web3.js";
import sharp from "sharp";
import { dataMode, SourceLog } from "./coingecko";
import { cached, getJson } from "./http";
import { normalizeName } from "./nft-name";
import { rpc } from "./solana-rpc";

/**
 * NFT sticker for the share card. Only NFTs that the wallet holds, from a verified collection that
 * CoinGecko lists for Solana (matched by the verified collection's on-chain name), are offered.
 * The CoinGecko match doubles as the spam filter: airdropped junk NFTs never qualify.
 * Not covered yet: compressed NFTs and Metaplex Core assets (need a DAS indexer).
 */

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const MPL = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const MAX_NFTS = 150;
const MAX_IMAGE_BYTES = 8_000_000;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"];

export interface CgCollection {
  id: string;
  name: string;
  floorNative: number | null;
  floorUsd: number | null;
  nativeSymbol: string;
  image: string | null;
}

export interface OwnedNft {
  mint: string;
  name: string;
  imageUrl: string | null;
  collection: CgCollection;
}

export interface MetadataFields {
  name: string;
  symbol: string;
  uri: string;
  collection: { verified: boolean; key: string } | null;
}

/** Borsh layout of Token Metadata (v1.x): key, update authority, mint, data{name,symbol,uri,fee,creators}, flags, collection. */
export function parseMetadata(b: Buffer): MetadataFields | null {
  try {
    let o = 1 + 32 + 32;
    const str = () => {
      const n = b.readUInt32LE(o);
      const s = b.subarray(o + 4, o + 4 + n).toString("utf8").replace(/\0/g, "").trim();
      o += 4 + n;
      return s;
    };
    const name = str();
    const symbol = str();
    const uri = str();
    o += 2; // seller fee bps
    if (b[o++]) o += 4 + b.readUInt32LE(o) * 34; // creators
    o += 2; // primary sale, is mutable
    if (b[o++]) o += 1; // edition nonce
    if (b[o++]) o += 1; // token standard
    let collection: MetadataFields["collection"] = null;
    if (b[o++]) collection = { verified: b[o] === 1, key: new PublicKey(b.subarray(o + 1, o + 33)).toBase58() };
    return { name, symbol, uri, collection };
  } catch {
    return null;
  }
}

function metadataPda(mint: string): string {
  return PublicKey.findProgramAddressSync([Buffer.from("metadata"), MPL.toBuffer(), new PublicKey(mint).toBuffer()], MPL)[0].toBase58();
}

async function multipleAccounts(keys: string[]): Promise<Array<Buffer | null>> {
  const out: Array<Buffer | null> = [];
  for (let i = 0; i < keys.length; i += 100) {
    const r = await rpc<{ value: Array<{ data: [string, string] } | null> }>("getMultipleAccounts", [
      keys.slice(i, i + 100),
      { encoding: "base64" },
    ]);
    out.push(...r.value.map((v) => (v ? Buffer.from(v.data[0], "base64") : null)));
  }
  return out;
}

/** CoinGecko's Solana NFT collections with floor prices, keyed by normalized name. One call, cached 1 h. */
export async function cgSolanaCollections(log?: SourceLog): Promise<Map<string, CgCollection>> {
  const mode = dataMode();
  if (mode === "dev-keyless") return new Map();
  const host = mode === "coingecko-pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const header = mode === "coingecko-pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  const path = "/nfts/markets?asset_platform_id=solana&per_page=250&page=1";
  const rows = await cached(`${mode}:${path}`, 60 * 60_000, () =>
    getJson<
      Array<{
        id: string;
        name: string;
        native_currency_symbol?: string;
        floor_price?: { native_currency?: number | null; usd?: number | null };
        image?: { small?: string | null; small_2x?: string | null };
      }>
    >(`${host}${path}`, { headers: { accept: "application/json", [header]: process.env.COINGECKO_API_KEY?.trim() ?? "" } }),
  );
  log?.add("coingecko", "CoinGecko · Solana NFT collections with floor prices", "/nfts/markets?asset_platform_id=solana");
  const map = new Map<string, CgCollection>();
  for (const r of rows) {
    map.set(normalizeName(r.name), {
      id: r.id,
      name: r.name,
      floorNative: r.floor_price?.native_currency ?? null,
      floorUsd: r.floor_price?.usd ?? null,
      nativeSymbol: (r.native_currency_symbol ?? "SOL").toUpperCase(),
      image: r.image?.small_2x ?? r.image?.small ?? null,
    });
  }
  return map;
}

/** NFTs this wallet holds from CoinGecko-listed, verified collections. Cached 5 min per wallet. */
export async function ownedListedNfts(owner: string): Promise<OwnedNft[]> {
  return cached(`nfts:${owner}`, 5 * 60_000, async () => {
    const collections = await cgSolanaCollections();
    if (collections.size === 0) return [];

    const accts = await rpc<{
      value: Array<{ account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number } } } } } }>;
    }>("getTokenAccountsByOwner", [owner, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }]);
    const mints = accts.value
      .map((a) => a.account.data.parsed.info)
      .filter((i) => i.tokenAmount.decimals === 0 && i.tokenAmount.amount === "1")
      .map((i) => i.mint)
      .slice(0, MAX_NFTS);
    if (mints.length === 0) return [];

    const metas = (await multipleAccounts(mints.map(metadataPda))).map((b) => (b ? parseMetadata(b) : null));
    const collKeys = [...new Set(metas.flatMap((m) => (m?.collection?.verified ? [m.collection.key] : [])))];
    if (collKeys.length === 0) return [];
    const collMetas = await multipleAccounts(collKeys.map(metadataPda));
    const collName = new Map(collKeys.map((k, i) => [k, collMetas[i] ? (parseMetadata(collMetas[i]!)?.name ?? null) : null]));

    const found: Array<{ nft: OwnedNft; uri: string }> = [];
    metas.forEach((m, i) => {
      if (!m?.collection?.verified) return;
      const name = collName.get(m.collection.key);
      const cg = name ? collections.get(normalizeName(name)) : undefined;
      if (cg) found.push({ nft: { mint: mints[i], name: m.name, imageUrl: null, collection: cg }, uri: m.uri });
    });

    // Resolve images (off-chain JSON) for the first dozen, in parallel, with a short timeout.
    await Promise.all(
      found.slice(0, 12).map(async ({ nft, uri }) => {
        if (!/^https:\/\//.test(uri)) return;
        try {
          const j = await getJson<{ image?: string }>(uri, { timeoutMs: 4_000, retries: 0 });
          if (j.image && /^https:\/\//.test(j.image)) nft.imageUrl = j.image;
        } catch {
          /* fall back to the collection image */
        }
      }),
    );
    return found.map((f) => f.nft);
  });
}

/**
 * Fetches an NFT image server-side (never from the reader's browser), with type, size and pixel limits,
 * and re-encodes the first frame as a 256×256 PNG: the card renderer cannot draw GIF or WebP, and the
 * picker then shows exactly what the card will. Returns a PNG data URI, or null.
 */
export async function imageAsDataUri(url: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  return cached(`img256:${url}`, 30 * 60_000, async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6_000);
      const res = await fetch(url, { signal: ctrl.signal, redirect: "follow" });
      clearTimeout(t);
      const type = res.headers.get("content-type")?.split(";")[0].trim() ?? "";
      if (!res.ok || !IMAGE_TYPES.includes(type)) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > MAX_IMAGE_BYTES) return null;
      const png = await sharp(buf, { animated: false, limitInputPixels: 4096 * 4096 })
        .resize(256, 256, { fit: "cover" })
        .png()
        .toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    } catch {
      return null;
    }
  });
}
