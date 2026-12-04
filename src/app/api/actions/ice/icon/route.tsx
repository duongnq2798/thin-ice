import { ImageResponse } from "next/og";
import { ACTION_HEADERS } from "@/lib/actions";
import { cardSafeText } from "@/lib/card";
import { keepText } from "@/lib/format";
import { liveField } from "@/lib/hero";
import { ogFonts } from "@/lib/og-fonts";
import type { IceState } from "@/lib/types";

export const maxDuration = 30;

const SALE = 100_000;

const C = {
  snow: "#f3f6f8",
  surface: "#ffffff",
  sunk: "#eaf0f4",
  ink: "#0b1620",
  muted: "#4a5966",
  accent: "#17557f",
  ice: "#bcd6e7",
  line: "#d3dde4",
};
const STATE: Record<IceState, { color: string; label: string }> = {
  solid: { color: "#0c6b58", label: "Solid" },
  firm: { color: "#2c6a7e", label: "Firm" },
  thin: { color: "#8a5300", label: "Thin ice" },
  cracking: { color: "#a3301c", label: "Cracking" },
  "open-water": { color: "#56626d", label: "Open water" },
  unpriced: { color: "#7b8a96", label: "Not measured" },
};

/** The Blink's picture: the home page's live field, drawn as bars. Every bar is one live Jupiter quote. */
export async function GET() {
  const [field, fonts] = await Promise.all([liveField(SALE).catch(() => null), ogFonts()]);
  const slabs = field?.slabs.slice(0, 8) ?? [];
  const time = field ? `${field.generatedAt.slice(0, 10)} · ${field.generatedAt.slice(11, 16)} UTC` : "";
  const img = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: C.snow, padding: "56px 60px", fontFamily: "Inter", color: C.ink }}>
        <div style={{ display: "flex", fontFamily: "Mono", fontSize: 22, color: C.accent, letterSpacing: 2 }}>THIN ICE · LIVE</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 64, lineHeight: 1.05, marginTop: 14 }}>
          What a $100k sale of each trending Solana token keeps
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44, gap: 26 }}>
          {slabs.length === 0 && <div style={{ display: "flex", fontSize: 26, color: C.muted }}>Live quotes are busy right now. Check any wallet below.</div>}
          {slabs.map((s) => {
            const r = Math.max(0, Math.min(1, s.ratio ?? 0));
            const st = STATE[s.state];
            return (
              <div key={s.mint} style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <div style={{ display: "flex", width: 170, fontSize: 28, fontWeight: 600 }}>{cardSafeText(s.symbol, 9)}</div>
                <div style={{ display: "flex", flex: 1, height: 40, background: C.sunk, borderRadius: 6, overflow: "hidden" }}>
                  <div style={{ display: "flex", width: `${Math.max(1.5, r * 100)}%`, height: "100%", background: C.ice, borderRight: `5px solid ${st.color}` }} />
                </div>
                <div style={{ display: "flex", width: 300, justifyContent: "flex-end", fontFamily: "Mono", fontSize: 23, color: st.color }}>
                  {s.ratio === null
                    ? "n/a"
                    : s.state === "open-water" && s.outUsd === 0
                      ? `no quote · ${st.label}`
                      : `${s.ratio > 1.005 ? "100%+" : keepText(s.ratio).replace(/^under /, "<")} · ${st.label}`}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", fontFamily: "Mono", fontSize: 19, color: C.muted }}>
          <div style={{ display: "flex" }}>Trending: CoinGecko API · quotes: Jupiter</div>
          <div style={{ display: "flex" }}>{time}</div>
        </div>
      </div>
    ),
    { width: 1000, height: 1000, fonts },
  );
  const headers = new Headers(img.headers);
  for (const [k, v] of Object.entries(ACTION_HEADERS)) headers.set(k, v);
  headers.set("cache-control", "public, max-age=300, s-maxage=300");
  return new Response(img.body, { status: 200, headers });
}
