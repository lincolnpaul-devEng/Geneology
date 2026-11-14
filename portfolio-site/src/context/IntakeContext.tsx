import React, { createContext, useContext, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { setIntakeClosed } from "@/components/ui/contact-modal"

type IntakeParts = { days: number; hours: number; mins: number; secs: number }

type IntakeContextType = {
  loading: boolean
  isClosed: boolean
  targetMs: number | null
  nowMs: number
  parts: IntakeParts
}

const IntakeContext = createContext<IntakeContextType>({
  loading: true,
  isClosed: false,
  targetMs: null,
  nowMs: Date.now(),
  parts: { days: 0, hours: 0, mins: 0, secs: 0 },
})

function parseTargetMs(raw: unknown): number | null {
  if (typeof raw !== "string" || !raw.trim()) return null
  const cleaned = raw.trim()
  let iso = cleaned.includes("T") ? cleaned : cleaned.replace(" ", "T")
  if (!iso.endsWith("Z") && !/[+-]\d{2}(:?\d{2})?$/.test(iso)) {
    iso += "Z"
  }
  const parsed = Date.parse(iso)
  if (Number.isFinite(parsed)) return parsed
  const fallback = Date.parse(cleaned)
  return Number.isFinite(fallback) ? fallback : null
}

export function IntakeProvider({ children }: { children: React.ReactNode }) {
  const [targetMs, setTargetMs] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!supabase) {
        if (!cancelled) setLoading(false)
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
          setTargetMs(null)
          return
        }
        setTargetMs(parseTargetMs(data.value))
      } catch {
        if (!cancelled) setTargetMs(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => {
      cancelled = true
      window.clearInterval(tick)
    }
  }, [])

  // If targetMs is null (and done loading) OR nowMs >= targetMs, intake is closed!
  const isClosed = !loading && (targetMs === null || nowMs >= targetMs)

  useEffect(() => {
    setIntakeClosed(isClosed)
  }, [isClosed])

  const diff = targetMs ? Math.max(0, targetMs - nowMs) : 0
  const parts: IntakeParts = {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    mins: Math.floor((diff % 3_600_000) / 60_000),
    secs: Math.floor((diff % 60_000) / 1000),
  }

  return (
    <IntakeContext.Provider value={{ loading, isClosed, targetMs, nowMs, parts }}>
      {children}
    </IntakeContext.Provider>
  )
}

export function useIntake() {
  return useContext(IntakeContext)
}
