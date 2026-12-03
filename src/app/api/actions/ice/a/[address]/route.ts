import { actionError, actionJson, actionOptions, originOf } from "@/lib/actions";
import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { isMintAccount } from "@/lib/token-report";

/**
 * A shared report link (/w/<address> or /t/<mint>) as a Blink for that one address.
 * GET stays fast: the icon is the address's share card, and the numbers are measured only when someone presses the button.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/actions/ice/a/[address]">) {
  const { address } = await ctx.params;
  if (!isValidSolanaAddress(address)) return actionError("That doesn't look like a Solana address.");
  const origin = originOf(req);
  const isToken = await isMintAccount(address).catch(() => false);
  return actionJson({
    type: "action",
    icon: `${origin}/api/card?${isToken ? "mint" : "address"}=${address}`,
    title: isToken ? "Thin Ice: how much of this token can really be sold?" : "Thin Ice: what would this wallet really sell for?",
    description: `${address} · Live Jupiter sell quotes next to CoinGecko prices. Read-only, nothing to sign.`,
    label: "Check the ice",
    links: {
      actions: [
        { type: "post", label: "Check the ice now", href: `/api/actions/ice?address=${address}` },
        { type: "post", label: "Check my wallet", href: "/api/actions/ice?target=me" },
      ],
    },
  });
}

export const OPTIONS = actionOptions;
