import type { Metadata } from "next";
import Link from "next/link";
import { BlinkPreview } from "@/components/blink-preview";

export const metadata: Metadata = {
  title: "Check the ice · Thin Ice as a Solana Blink",
  description: "Thin Ice as a Solana Action: check what any wallet or token would really sell for from a link. Read-only, nothing to sign.",
};

/** /check is the Action's shareable URL (actions.json maps it to /api/actions/ice). In a browser it renders the Action itself. */
export default function CheckPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-10">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_28rem] lg:items-start">
        <div>
          <p className="ledger text-caption text-muted">Solana Action · Blink</p>
          <h1 className="mt-3 font-display text-h1">Check the ice, from a link</h1>
          <p className="mt-4 text-lead text-muted max-w-[56ch]">
            Thin Ice also speaks the Solana Actions spec. Any Action-aware client can turn this link, or any shared
            report link, into a card that measures a wallet or token in place.
          </p>
          <ul className="mt-6 space-y-3 text-muted max-w-[60ch]">
            <li>
              <strong className="text-ink">Read-only.</strong> The Action never returns a transaction. It reads a public
              address and answers with the same report the site shows.
            </li>
            <li>
              <strong className="text-ink">Every report link is one.</strong>{" "}
              <code className="ledger text-small">/actions.json</code> maps <code className="ledger text-small">/w/…</code> and{" "}
              <code className="ledger text-small">/t/…</code> to a Blink for that wallet or token.
            </li>
            <li>
              <strong className="text-ink">Rendered here for real.</strong> The card on this page calls the public Action
              endpoints exactly as a Blink client does: <code className="ledger text-small">GET</code> for the card,{" "}
              <code className="ledger text-small">POST</code> with your account for the answer.
            </li>
          </ul>
          <p className="mt-6 text-small text-muted max-w-[60ch]">
            Unfurling Blinks inside X relied on Dialect&apos;s registry and dial.to, both offline since November 2026, so
            this page is the dependable way to try it.{" "}
            <Link href="/" className="text-accent underline underline-offset-4">
              Back to Thin Ice
            </Link>
          </p>
        </div>
        <BlinkPreview endpoint="/api/actions/ice" />
      </div>
    </div>
  );
}
