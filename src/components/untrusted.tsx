import { cleanUntrusted } from "@/lib/search";

/**
 * Text from outside the product (token names and symbols come from onchain metadata, set by anyone).
 * Rendered as a text node only, in the machine voice, cleaned, truncated, direction-isolated.
 */
export function Untrusted({ text, max = 24, className = "" }: { text: string | null | undefined; max?: number; className?: string }) {
  // strip control, zero-width and bidi-override characters (the same cleaning symbolKey compares on)
  const clean = cleanUntrusted(text);
  const shown = clean.length > max ? `${clean.slice(0, max - 1)}…` : clean || "?";
  return (
    <bdi className={`ledger ${className}`} title={clean.length > max ? clean : undefined}>
      {shown}
    </bdi>
  );
}
