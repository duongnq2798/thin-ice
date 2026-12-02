import type { NextRequest } from "next/server";
import { ownedListedNfts } from "@/lib/nft";
import { isValidSolanaAddress } from "@/lib/solana-rpc";

/** NFTs this wallet holds from CoinGecko-listed, verified Solana collections: the sticker choices. */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") ?? "";
  if (!isValidSolanaAddress(address)) return Response.json({ error: "invalid-input" }, { status: 400 });
  try {
    const nfts = await ownedListedNfts(address);
    return Response.json(
      {
        nfts: nfts.map((n) => ({
          mint: n.mint,
          name: n.name,
          collection: { id: n.collection.id, name: n.collection.name, floorNative: n.collection.floorNative, nativeSymbol: n.collection.nativeSymbol, floorUsd: n.collection.floorUsd },
        })),
        source: "/nfts/markets?asset_platform_id=solana (CoinGecko) + Token Metadata via Solana RPC",
      },
      { headers: { "cache-control": "private, max-age=120" } },
    );
  } catch {
    return Response.json({ error: "upstream", message: "Couldn't read this wallet's NFTs right now." }, { status: 502 });
  }
}
