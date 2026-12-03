import type { Metadata } from "next";
import Link from "next/link";
import { AddressForm } from "@/components/address-form";

export const metadata: Metadata = {
  title: "Check the ice · Thin Ice Blink",
  description: "A Solana Blink: check what any wallet or token would really sell for, right inside a post. Read-only.",
};

/** /check is the Blink's shareable URL (actions.json maps it to /api/actions/ice). People who open it in a browser get the form. */
export default function CheckPage() {
  const blink = "https://dial.to/?action=solana-action:https://thin-ice-phi.vercel.app/api/actions/ice";
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-10">
      <p className="ledger text-caption text-muted">Solana Blink</p>
      <h1 className="mt-3 font-display text-h1">Check the ice</h1>
      <p className="mt-4 text-lead text-muted max-w-[60ch]">
        This link is also a Solana Action. In a Blink-aware client it unfolds into a card that checks any wallet or token
        without leaving the post: read-only, nothing to sign.
      </p>
      <div className="mt-8">
        <AddressForm />
      </div>
      <p className="mt-6 text-small text-muted">
        Try it as a Blink:{" "}
        <a href={blink} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
          open on dial.to ↗
        </a>{" "}
        · <Link href="/" className="underline underline-offset-4">Home</Link>
      </p>
    </div>
  );
}
