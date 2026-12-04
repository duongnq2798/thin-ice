import type { Metadata } from "next";
import { LIMITS_ITEMS } from "@/lib/limits";

export const metadata: Metadata = { title: "Limits · Thin Ice" };

export default function LimitsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-10">
      <h1 className="font-display text-h1">What Thin Ice can and can&apos;t tell you</h1>
      <dl className="mt-10 space-y-8">
        {LIMITS_ITEMS.map(({ id, title, body }) => (
          <div key={title} id={id} className={id ? "scroll-mt-6 target:rounded-card target:outline target:outline-2 target:outline-offset-8 target:outline-accent" : undefined}>
            <dt className="font-display text-title">{title}</dt>
            <dd className="mt-2 text-muted max-w-[65ch]">{body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
