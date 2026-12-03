import { actionError, actionJson, actionOptions, originOf } from "@/lib/actions";
import { blinkSummary } from "@/lib/blink-summary";
import { isValidSolanaAddress } from "@/lib/solana-rpc";

export const maxDuration = 60;

const ADDRESS_PARAM = [{ type: "text", name: "address", label: "Any Solana wallet or token address", required: true }];

/** "Check the ice" as a Solana Action: read-only, no transaction, the answer comes back inline. */
export function GET(req: Request) {
  const origin = originOf(req);
  return actionJson({
    type: "action",
    icon: `${origin}/api/actions/ice/icon`,
    title: "Thin Ice: what would this wallet really sell for?",
    description:
      "Wallets show balance × last price. Thin Ice asks the market: a live Jupiter quote to sell each token into USDC, next to its CoinGecko price. Read-only, nothing to sign.",
    label: "Check the ice",
    links: {
      actions: [
        { type: "post", label: "Check my wallet", href: "/api/actions/ice?target=me" },
        { type: "post", label: "Check", href: "/api/actions/ice?address={address}", parameters: ADDRESS_PARAM },
      ],
    },
  });
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  let account = "";
  try {
    const body = (await req.json()) as { account?: unknown };
    account = typeof body.account === "string" ? body.account.trim() : "";
  } catch {
    // A missing body is fine when an address was given.
  }
  const target = (url.searchParams.get("target") === "me" ? account : url.searchParams.get("address") ?? account).trim();
  if (!isValidSolanaAddress(target)) return actionError("That doesn't look like a Solana address.");

  try {
    const s = await blinkSummary(target);
    const origin = originOf(req);
    return actionJson({
      type: "post",
      message: `${s.title} ${s.description}`,
      links: {
        next: {
          type: "inline",
          action: {
            type: "action",
            icon: `${origin}${s.cardPath}`,
            title: s.title,
            description: s.description,
            label: "Open the full report",
            links: {
              actions: [
                { type: "external-link", label: "Open the full report", href: `/api/actions/ice/open?address=${target}` },
                { type: "post", label: "Check another", href: "/api/actions/ice?address={address}", parameters: ADDRESS_PARAM },
              ],
            },
          },
        },
      },
    });
  } catch {
    return actionError("CoinGecko or Jupiter didn't answer in time. Try again in a minute.", 502);
  }
}

export const OPTIONS = actionOptions;
