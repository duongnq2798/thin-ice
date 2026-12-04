import "server-only";
import { cacheLife } from "next/cache";
import { liveField, type LiveField } from "./hero";
import { homeCardModel, type HomeCardModel } from "./home-card";

/** The share card never waits longer than this for the live field; past it, the concept card (no numbers) is drawn. */
const LIVE_TIMEOUT_MS = 8_000;

/**
 * The home share card's data: the home page's own live field ($10k sale quotes for the top trending tokens), cached
 * for an hour. A failed or slow load caches the concept card for a minute only, so the next request tries again.
 */
export async function homeCardData(): Promise<HomeCardModel> {
  "use cache";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let field: LiveField | null = null;
  try {
    field = await Promise.race([
      liveField(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), LIVE_TIMEOUT_MS);
      }),
    ]);
  } catch {
    field = null;
  } finally {
    clearTimeout(timer);
  }
  const model = homeCardModel(field);
  if (model.kind === "live") cacheLife("hours");
  else cacheLife("minutes");
  return model;
}
