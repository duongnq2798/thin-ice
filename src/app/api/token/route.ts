import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { buildTokenReport, isMintAccount, TokenReportError } from "@/lib/token-report";

export const maxDuration = 60;

/** GET /api/token?mint=… → how much of this token the market can absorb, with sources. */
export async function GET(request: Request) {
  const mint = new URL(request.url).searchParams.get("mint")?.trim() ?? "";
  if (!isValidSolanaAddress(mint)) {
    return Response.json({ error: { code: "invalid-address", message: "That doesn't look like a Solana address." } }, { status: 400 });
  }
  try {
    if (!(await isMintAccount(mint))) {
      return Response.json({ error: { code: "not-a-token", message: "That address is not a token mint." } }, { status: 400 });
    }
    const report = await buildTokenReport(mint);
    return Response.json(report, { headers: { "cache-control": "private, max-age=20" } });
  } catch (e) {
    if (e instanceof TokenReportError) {
      return Response.json({ error: { code: e.code, message: e.message } }, { status: e.code === "no-price" ? 404 : 502 });
    }
    console.error("token report failed", e);
    return Response.json({ error: { code: "internal", message: "Something went wrong building this token report." } }, { status: 500 });
  }
}
