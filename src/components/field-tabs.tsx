"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { DUR, floeTransition, ritual, SWITCH_LAG, switchLag, type SlotState } from "@/lib/floe-motion";

export interface FieldView {
  key: string;
  label: string;
  /** The line inviting the switch to the next size, counted from the transitions it will play. */
  invite: string;
  headline: string;
  note: string;
}

/** Entrance animations (globals.css) that wait for the field to be seen. */
const ENTRANCE = new Set(["floe-surface", "fade-in", "drift"]);

/**
 * Switches the hero between sale sizes. Every floe of every size is server-drawn from its own live quotes into one
 * SVG; this picks the visible layer and plays the change on the same floe: worse ice cracks, open water sinks,
 * switching back mends (src/lib/floe-motion.ts). With reduced motion it only swaps the layer.
 */
export function FieldTabs({ views, svg, title }: { views: FieldView[]; svg: ReactNode; title: ReactNode }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const running = useRef<Animation[]>([]);
  const v = views[active] ?? views[0];

  // Motion only while the field is on screen. If it is below the fold on load, its entrance waits for it.
  useEffect(() => {
    const el = field.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let first = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (first && !e.isIntersecting && el.getAnimations) {
          for (const a of el.getAnimations({ subtree: true })) {
            if ("animationName" in a && ENTRANCE.has((a as CSSAnimation).animationName)) a.currentTime = 0;
          }
        }
        first = false;
        el.toggleAttribute("data-still", !e.isIntersecting);
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function select(next: number) {
    if (next === active || !views[next]) return;
    for (const a of running.current) a.cancel();
    running.current = [];
    const el = field.current;
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && !still && typeof el.animate === "function") {
      for (const slot of el.querySelectorAll<SVGGElement>("[data-slot]")) {
        const state = (n: number) => {
          const s = slot.getAttribute(`data-s${n}`);
          return (s === null || s === "none" ? null : s) as SlotState;
        };
        const to = state(next);
        const kind = floeTransition(state(active), to, slot.dataset.same === "1");
        const k = Number(slot.dataset.k) || 1;
        // A wave in trending order: each slot starts a little after the one before (globals.css delays its hide to match).
        const lag = switchLag(Number(slot.dataset.slot) || 0);
        for (const step of ritual(kind, k, to === "cracking")) {
          const layer = slot.querySelector<SVGElement>(`.lyr[data-v="${step.layer === "out" ? active : next}"]`);
          const parts = step.part === "drift" ? layer?.querySelectorAll<SVGGElement>(".drift") : layer?.querySelectorAll<SVGGElement>(`[data-part="${step.part}"]`);
          for (const part of parts ?? []) {
            // A drifting piece starts from its own offset, the one its entrance starts from.
            const from = part.style.getPropertyValue("--from") || "0px";
            const frames = step.keyframes.map((f) => (f.transform ? { ...f, transform: f.transform.replace("var(--from)", from) } : f));
            running.current.push(
              part.animate(frames as Keyframe[], {
                duration: step.duration,
                delay: step.delay + lag,
                easing: step.easing,
                // The outgoing layer stays faded until the next switch cancels it; the incoming one waits unseen.
                fill: step.layer === "out" ? "forwards" : "backwards",
              }),
            );
          }
        }
      }
      // Once every step has played and the outgoing layer is hidden (globals.css hides it after --dur-story plus the
      // slot's lag), let go of them: nothing changes on screen, and no finished animation is held.
      const batch = running.current;
      const hidden = new Promise((r) => setTimeout(r, DUR.story + SWITCH_LAG.max + DUR.instant));
      Promise.all([hidden, ...batch.map((a) => a.finished)]).then(
        () => batch.forEach((a) => a.cancel()),
        () => {}, // a newer switch cancelled this one
      );
    }
    setActive(next);
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? views.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const n = (to + views.length) % views.length;
    select(n);
    tabs.current[n]?.focus();
  }

  return (
    <figure className="rounded-card border border-line bg-snow overflow-hidden" aria-labelledby="ice-now">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3">
        {title}
        {views.length > 1 && (
          <div
            role="tablist"
            aria-label="Sale size"
            className="relative grid rounded-pill border border-line bg-surface p-1"
            style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }}
          >
            {/* The selected size: one pill that slides, so the switch reads as the same control changing. */}
            <span
              aria-hidden="true"
              className="seg-thumb absolute inset-y-1 left-1 rounded-pill bg-accent"
              style={{ width: `calc((100% - 0.5rem) / ${views.length})`, transform: `translateX(${active * 100}%)` }}
            />
            {views.map((x, i) => (
              <button
                key={x.key}
                ref={(b) => {
                  tabs.current[i] = b;
                }}
                id={`${id}-tab-${i}`}
                role="tab"
                type="button"
                aria-selected={i === active}
                aria-controls={`${id}-panel`}
                tabIndex={i === active ? 0 : -1}
                onClick={() => select(i)}
                onKeyDown={(e) => onKey(e, i)}
                className={`ledger relative h-8 whitespace-nowrap rounded-pill px-3 text-small ${i === active ? "text-accent-ink" : "text-ink hover:text-accent"}`}
              >
                Sell {x.label.replace(" sale", "")}
              </button>
            ))}
          </div>
        )}
      </div>
      {views.length > 1 && (
        // What the switch will do, in counts from the real quotes. Every size's line shares one cell, so the card never jumps.
        <div className="field-invite grid px-4 pt-1 text-small text-muted">
          {views.map((x, i) => (
            <p key={x.key} className="caption-layer [grid-area:1/1]" data-on={i === active ? "" : undefined}>
              {x.invite}
            </p>
          ))}
        </div>
      )}
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} ref={field} className="ice-field" data-view={active}>
        {svg}
      </div>
      <figcaption className="field-caption border-t border-line bg-surface px-4 py-3">
        {/* Every size's caption is laid out in the same cell, so switching never moves the page; only one shows. */}
        <div className="grid" aria-hidden="true">
          {views.map((x, i) => (
            <div key={x.key} className="caption-layer [grid-area:1/1]" data-on={i === active ? "" : undefined}>
              <p className="text-small font-medium text-ink">{x.headline}</p>
              <p className="ledger mt-1 text-caption text-muted">{x.note}</p>
            </div>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {v.headline} {v.note}
        </p>
      </figcaption>
    </figure>
  );
}
