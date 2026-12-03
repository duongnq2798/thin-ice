import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

type OgFont = { name: string; data: Buffer; weight: 400 | 600; style: "normal" };

let fontsPromise: Promise<OgFont[]> | null = null;

/** The OFL fonts used by server-drawn images (share cards, Blink icon), read once from disk. */
export function ogFonts(): Promise<OgFont[]> {
  fontsPromise ??= Promise.all(
    [
      ["Serif", "instrument-serif-latin-400-normal.woff", 400],
      ["Inter", "inter-latin-400-normal.woff", 400],
      ["Inter", "inter-latin-600-normal.woff", 600],
      ["Mono", "jetbrains-mono-latin-400-normal.woff", 400],
      ["Mono", "jetbrains-mono-latin-600-normal.woff", 600],
    ].map(async ([name, file, weight]) => ({
      name: name as string,
      data: await readFile(join(process.cwd(), "assets/fonts", file as string)),
      weight: weight as 400 | 600,
      style: "normal" as const,
    })),
  );
  return fontsPromise;
}
