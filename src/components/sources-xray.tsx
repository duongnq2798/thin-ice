import type { Source } from "@/lib/types";

/** Every endpoint behind the page, one line per endpoint, with every source id kept as an anchor target. */
export function SourcesXray({ sources, intro }: { sources: Source[]; intro: React.ReactNode }) {
  const groups = new Map<string, Source[]>();
  for (const s of sources) {
    const k = `${s.provider}|${s.label}|${s.endpoint}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return (
    <section aria-labelledby="xray" className="mt-16">
      <h2 id="xray" className="font-display text-h2 border-b border-line pb-3">
        Where every number came from
      </h2>
      <p className="mt-3 text-small text-muted max-w-[65ch]">{intro}</p>
      <ul className="mt-6 divide-y divide-line rounded-card border border-line bg-surface">
        {[...groups.values()].map((list) => (
          <li key={list[0].id} className="px-4 py-3 grid gap-1 sm:grid-cols-[1fr_auto] text-small">
            <div>
              {list.map((s) => (
                <span key={s.id} id={s.id} />
              ))}
              <p className="text-ink">{list[0].label}</p>
              <p className="ledger text-caption text-muted break-all">{list[0].endpoint}</p>
            </div>
            <p className="ledger text-caption text-muted sm:text-right">
              {list.length} call{list.length > 1 ? "s" : ""} · {list[0].fetchedAt.slice(11, 19)} UTC
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
