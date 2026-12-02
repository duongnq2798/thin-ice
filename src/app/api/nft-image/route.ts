import type { NextRequest } from "next/server";
import { imageAsDataUri, ownedListedNfts } from "@/lib/nft";
import { isValidSolanaAddress } from "@/lib/solana-rpc";

/** Thumbnail proxy: the reader's browser never contacts NFT image hosts directly. Only eligible NFTs. */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") ?? "";
  const mint = req.nextUrl.searchParams.get("mint") ?? "";
  if (!isValidSolanaAddress(address) || !isValidSolanaAddress(mint)) return new Response(null, { status: 400 });
  const nft = (await ownedListedNfts(address).catch(() => [])).find((n) => n.mint === mint);
  if (!nft) return new Response(null, { status: 404 });
  const uri = (await imageAsDataUri(nft.imageUrl)) ?? (await imageAsDataUri(nft.collection.image));
  if (!uri) return new Response(null, { status: 404 });
  const [, type, b64] = uri.match(/^data:([^;]+);base64,(.*)$/) ?? [];
  return new Response(Buffer.from(b64, "base64"), {
    headers: { "content-type": type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
