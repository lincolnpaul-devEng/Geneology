import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

type Parts = { days: number; hours: number; mins: number; secs: number }

function partsUntil(targetMs: number, nowMs: number): Parts {
  const diff = Math.max(0, targetMs - nowMs)
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  const mins = Math.floor((diff % 3_600_000) / 60_000)
  const secs = Math.floor((diff % 60_000) / 1000)
  return { days, hours, mins, secs }
}

const FALLBACK_MS = () => Date.now() + 4 * 86_400_000 + 7 * 3_600_000 + 7 * 60_000

export function OpeningCountdown() {
  const [targetMs, setTargetMs] = useState<number | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!supabase) {
        if (!cancelled) setTargetMs(FALLBACK_MS())
        return
      }
      try {
        const { data, error } = await supabase
          .from("tedora_site_settings")
          .select("value")
          .eq("key", "next_opening_at")
          .maybeSingle()

        if (cancelled) return
        if (error || !data?.value) {
          setTargetMs(FALLBACK_MS())
          return
        }
        const parsed = Date.parse(data.value)
        setTargetMs(Number.isFinite(parsed) ? parsed : FALLBACK_MS())
      } catch {
        if (!cancelled) setTargetMs(FALLBACK_MS())
      }
    }

    load()
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => {
      cancelled = true
      window.clearInterval(tick)
    }
  }, [])

  const p = partsUntil(targetMs ?? FALLBACK_MS(), nowMs)
  const dim = "rgba(255,61,61,0.65)"

  return (
    <p
      style={{
        color: "var(--token-74be2a00-f316-4942-800c-cc697c2d3d7f,rgb(255,61,61))",
        fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
        fontWeight: 700,
        fontSize: "10px",
        lineHeight: "1em",
        fontStyle: "normal",
        letterSpacing: "0em",
        margin: "0px",
        padding: "0px",
        visibility: "visible",
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
      }}
      aria-live="polite"
      aria-label={`Next opening in ${p.days} days ${p.hours} hours ${p.mins} minutes ${p.secs} seconds`}
    >
      {p.days} <span style={{ color: dim }}>DAYS</span> {p.hours}{" "}
      <span style={{ color: dim }}>HRS</span> {p.mins}{" "}
      <span style={{ color: dim }}>MINS</span> {p.secs}{" "}
      <span style={{ color: dim }}>SECS</span>
    </p>
  )
}
