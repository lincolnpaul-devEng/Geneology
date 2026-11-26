import { useIntake } from "@/context/IntakeContext";

export function OpeningCountdown() {
  const { loading, isClosed, parts } = useIntake();

  if (loading) {
    return (
      <p
        className="font-mono-editorial text-[11px] font-semibold tracking-[0.06em] text-[#6b7280] m-0 whitespace-nowrap"
        aria-live="polite"
      >
        SYNCING DEADLINE...
      </p>
    );
  }

  if (isClosed) {
    return (
      <div className="text-center max-w-[280px] mx-auto">
        <p
          className="text-[11px] font-semibold leading-snug text-[#9b4a4a] m-0"
          aria-live="polite"
        >
          Registrations for this intake is closed.
        </p>
        <p className="text-[10px] font-medium leading-snug text-[#6b7280] mt-0.5 m-0">
          Please wait for the registration of the next slot.
        </p>
      </div>
    );
  }

  return (
    <p
      className="font-mono-editorial text-[11px] font-semibold text-[#9b4a4a] tabular-nums whitespace-nowrap m-0"
      aria-live="polite"
      aria-label={`Current intake closes in ${parts.days} days ${parts.hours} hours ${parts.mins} minutes ${parts.secs} seconds`}
    >
      {parts.days} <span className="text-[#6b7280] font-normal">DAYS</span>{" "}
      {parts.hours} <span className="text-[#6b7280] font-normal">HRS</span>{" "}
      {parts.mins} <span className="text-[#6b7280] font-normal">MINS</span>{" "}
      {parts.secs} <span className="text-[#6b7280] font-normal">SECS</span>
    </p>
  );
}
