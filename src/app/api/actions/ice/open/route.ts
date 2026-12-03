import { actionError, actionJson, actionOptions, originOf } from "@/lib/actions";
import { isMintAccount } from "@/lib/token-report";
import { isValidSolanaAddress } from "@/lib/solana-rpc";

/** The Blink's "Open the full report" button: sends the reader to the page with every source. */
export async function POST(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  if (!isValidSolanaAddress(address)) return actionError("That doesn't look like a Solana address.");
  const path = (await isMintAccount(address).catch(() => false)) ? `/t/${address}` : `/w/${address}`;
  return actionJson({ type: "external-link", externalLink: `${originOf(req)}${path}` });
}

export const OPTIONS = actionOptions;
