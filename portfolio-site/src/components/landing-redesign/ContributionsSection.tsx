"use client"

import { useEffect, useState } from "react"
import ContributionSkyline, {
  type ContributionDay,
} from "@/components/ui/contribution-skyline"
import { fetchProjectContributions } from "@/lib/supabase"

/** Tedora lime activity palette — matches brand #d0fe16. */
const TEDORA_PALETTE = {
  light: ["#e8f9a8", "#d0fe16", "#9bc400", "#5a7800"],
  dark: ["#3a4a0a", "#6b8a00", "#a8d000", "#d0fe16"],
}

/**
 * Proof-of-shipping skyline: a year of project contribution days managed in
 * FounderOS → Settings → Tedora portfolio. Placed after the engineering story.
 */
export function ContributionsSection() {
  const [data, setData] = useState<ContributionDay[] | undefined>(undefined)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const days = await fetchProjectContributions()
      if (cancelled) return
      setData(days.length ? days : undefined)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section
      className="framer-contributions-section"
      style={{
        width: "100%",
        maxWidth: "100%",
        padding: "clamp(48px, 8vw, 96px) clamp(16px, 4vw, 48px)",
        background:
          "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(12,14,8,0.92) 18%, rgba(8,10,6,1) 100%)",
        color: "#f4f4f0",
        boxSizing: "border-box",
      }}
      aria-label="Project contribution activity"
    >
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <p
          style={{
            margin: "0 0 10px",
            fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#d0fe16",
          }}
        >
          Shipping cadence
        </p>
        <h2
          className="framer-text framer-styles-preset-j73nfc"
          style={{
            margin: "0 0 12px",
            textAlign: "left",
            color: "#f4f4f0",
            fontSize: "clamp(28px, 4vw, 42px)",
            lineHeight: 1.1,
          }}
        >
          A year of project contributions
        </h2>
        <p
          style={{
            margin: "0 0 28px",
            maxWidth: 560,
            fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
            fontSize: 15,
            lineHeight: 1.5,
            color: "rgba(244,244,240,0.62)",
          }}
        >
          Live activity across active Tedora projects — managed from FounderOS,
          rendered here as a heat map that folds into a skyline.
        </p>

        {ready ? (
          <ContributionSkyline
            data={data}
            palette={TEDORA_PALETTE}
            unit="contribution"
            defaultView="3d"
            className="contribution-skyline--tedora"
            footer="Managed in FounderOS · drag to orbit in 3D"
          />
        ) : (
          <div
            style={{
              minHeight: 280,
              borderRadius: 12,
              border: "1px solid rgba(244,244,240,0.12)",
              background: "rgba(0,0,0,0.35)",
            }}
            aria-hidden="true"
          />
        )}
      </div>
    </section>
  )
}
