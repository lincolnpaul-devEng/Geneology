"use client";

import { useEffect, useState } from "react";
import ContributionSkyline, {
  type ContributionDay,
} from "@/components/ui/contribution-skyline";
import { fetchProjectContributions } from "@/lib/supabase";

/** Light olive editorial palette matched to Tedora's landing theme. */
const TEDORA_LIGHT_PALETTE = ["#e6efd8", "#bdd49d", "#7f9f56", "#4a672a"];

/**
 * Proof-of-shipping skyline: a year of project contribution days managed in
 * FounderOS -> Settings -> Tedora portfolio.
 */
export function ContributionsSection() {
  const [data, setData] = useState<ContributionDay[] | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    ;(async () => {
      const days = await fetchProjectContributions();
      if (cancelled) return;
      setData(days.length ? days : undefined);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      className="framer-contributions-section w-full px-4 sm:px-8 py-14 sm:py-20 bg-[#fdfdfd] text-[#141414]"
      aria-label="Project contribution activity"
    >
      <div className="max-w-[1140px] mx-auto">
        <p className="font-mono-editorial text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5a7536] mb-2.5 m-0">
          Shipping cadence
        </p>
        <h2 className="font-serif-editorial text-[32px] sm:text-[42px] leading-[1.08] font-[450] text-[#111111] mb-3 m-0">
          A year of project contributions
        </h2>
        <p className="text-[15px] leading-[1.6] text-[#525252] max-w-[560px] mb-7 m-0">
          Live activity across active Tedora projects — managed from FounderOS,
          rendered here as a heat map that folds into a skyline.
        </p>

        {ready ? (
          <ContributionSkyline
            data={data}
            palette={TEDORA_LIGHT_PALETTE}
            unit="contribution"
            defaultView="3d"
            className="contribution-skyline--tedora shadow-[0_12px_34px_-24px_rgba(20,30,40,0.16)]"
            footer="Managed in FounderOS · drag to orbit in 3D"
          />
        ) : (
          <div
            className="min-h-[280px] rounded-[12px] border border-[#e6e8e2] bg-white"
            aria-hidden="true"
          />
        )}
      </div>
    </section>
  );
}
