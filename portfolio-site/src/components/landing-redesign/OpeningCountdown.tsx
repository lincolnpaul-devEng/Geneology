import React from "react"
import { useIntake } from "@/context/IntakeContext"

export function OpeningCountdown() {
  const { loading, isClosed, parts } = useIntake()
  const dim = "rgba(255,61,61,0.65)"

  if (loading) {
    return (
      <p
        style={{
          color: "var(--token-74be2a00-f316-4942-800c-cc697c2d3d7f,rgb(255,61,61))",
          fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
          fontWeight: 700,
          fontSize: "10px",
          lineHeight: "1em",
          fontStyle: "normal",
          letterSpacing: "0.08em",
          margin: "0px",
          padding: "0px",
          visibility: "visible",
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
          opacity: 0.75,
        }}
        aria-live="polite"
      >
        SYNCING DEADLINE...
      </p>
    )
  }

  if (isClosed) {
    return (
      <div style={{ textAlign: "center", maxWidth: "260px", margin: "0 auto" }}>
        <p
          style={{
            color: "var(--token-74be2a00-f316-4942-800c-cc697c2d3d7f,rgb(255,61,61))",
            fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
            fontWeight: 700,
            fontSize: "10.5px",
            lineHeight: "1.25em",
            margin: "0px",
            padding: "0px",
            whiteSpace: "normal",
          }}
          aria-live="polite"
        >
          Registrations for this intake is closed.
        </p>
        <p
          style={{
            color: "rgba(255, 255, 255, 0.55)",
            fontFamily: '"Mona Sans","Mona Sans Placeholder",sans-serif',
            fontWeight: 500,
            fontSize: "9px",
            lineHeight: "1.2em",
            marginTop: "2px",
            margin: "0px",
            padding: "0px",
            whiteSpace: "normal",
          }}
        >
          Please wait for the registration of the next slot.
        </p>
      </div>
    )
  }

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
      aria-label={`Current intake closes in ${parts.days} days ${parts.hours} hours ${parts.mins} minutes ${parts.secs} seconds`}
    >
      {parts.days} <span style={{ color: dim }}>DAYS</span> {parts.hours}{" "}
      <span style={{ color: dim }}>HRS</span> {parts.mins}{" "}
      <span style={{ color: dim }}>MINS</span> {parts.secs}{" "}
      <span style={{ color: dim }}>SECS</span>
    </p>
  )
}
