"use client";

import { useId, useState, type ReactNode } from "react";

export interface FieldView {
  key: string;
  label: string;
  headline: string;
  note: string;
  svg: ReactNode;
}

/** Switches the hero between sale sizes. Every view is server-drawn from its own live quotes; this only picks one. */
export function FieldTabs({ views }: { views: FieldView[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const v = views[active] ?? views[0];
  return (
    <figure className="relative rounded-card border border-line bg-snow overflow-hidden">
      {views.length > 1 && (
        <div role="tablist" aria-label="Sale size" className="absolute left-3 top-3 z-10 flex gap-1 rounded-pill border border-line bg-surface p-1">
          {views.map((x, i) => (
            <button
              key={x.key}
              id={`${id}-tab-${i}`}
              role="tab"
              type="button"
              aria-selected={i === active}
              aria-controls={`${id}-panel`}
              onClick={() => setActive(i)}
              className={`ledger h-8 rounded-pill px-3 text-caption ${i === active ? "bg-accent text-accent-ink" : "text-ink hover:bg-sunk"}`}
            >
              Sell {x.label.replace(" sale", "")}
            </button>
          ))}
        </div>
      )}
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`}>
        {views.map((x, i) => (
          <div key={x.key} hidden={i !== active}>
            {x.svg}
          </div>
        ))}
      </div>
      <figcaption className="border-t border-line bg-surface px-4 py-3" aria-live="polite">
        <p className="text-small font-medium text-ink">{v.headline}</p>
        <p className="ledger mt-1 text-caption text-muted">{v.note}</p>
      </figcaption>
    </figure>
  );
}
