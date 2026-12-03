/**
 * Solana Actions (Blinks) plumbing: https://solana.com/docs/advanced/actions
 * Thin Ice's Blink is read-only. It never returns a transaction; it reads a public address and answers inline.
 */
export const ACTION_VERSION = "2.4";
export const SOLANA_MAINNET = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

export const ACTION_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": ACTION_VERSION,
  "X-Blockchain-Ids": SOLANA_MAINNET,
};

export function actionJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...ACTION_HEADERS, "cache-control": "no-store" } });
}

export function actionError(message: string, status = 400): Response {
  return actionJson({ message }, status);
}

export function actionOptions(): Response {
  return new Response(null, { status: 204, headers: ACTION_HEADERS });
}

/** The public origin for absolute URLs in action responses (Blink clients need absolute icon URLs). */
export function originOf(req: Request): string {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : new URL(req.url).origin;
}
