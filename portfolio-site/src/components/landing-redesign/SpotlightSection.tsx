import { TedoraLiquidGlassPromo } from "../tedora-liquid-glass-promo/TedoraLiquidGlassPromo";
import { TickerSection } from "./TickerSection";

export function SpotlightSection() {
  return (
    <>
      <section className="w-full px-4 sm:px-8 py-10 sm:py-14 bg-[#fdfdfd]">
        <div className="max-w-[1200px] mx-auto rounded-[28px] bg-[#fafafa] border border-[#e6e8e2] p-5 sm:p-8 lg:p-10 shadow-[0_14px_38px_-26px_rgba(20,30,40,0.16)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            <div className="lg:col-span-7 rounded-[20px] overflow-hidden border border-[#e2e5dd] bg-[#0b0d09] shadow-sm">
              <TedoraLiquidGlassPromo />
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="w-[92px] sm:w-[136px] rounded-[10px] overflow-hidden border border-[#ececec] bg-white p-1.5">
                <img
                  decoding="auto"
                  loading="lazy"
                  width="1955"
                  height="400"
                  src="/dev.png"
                  alt="Tedora engineering practice"
                  className="w-full h-auto block rounded-[6px] object-cover"
                />
              </div>

              <h2 className="font-serif-editorial text-[30px] sm:text-[36px] leading-[1.1] font-[450] text-[#111111] m-0">
                We engineer{" "}
                <span className="text-[#5a7536] italic">
                  production-ready software
                </span>{" "}
                built to ship and survive heavy user traffic
              </h2>

              <p className="font-mono-editorial text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a7536] m-0">
                Here&apos;s what that means for your company:
              </p>

              <div className="space-y-3 text-[14.5px] leading-[1.65] text-[#454545]">
                <p className="m-0">
                  Whether you are scaling a fast-moving startup, launching an enterprise system, or automating mission-critical workflows with AI...
                </p>
                <p className="m-0">
                  Tedora Limited doesn&apos;t just build prototypes that look good in presentations. We architect resilient, data-intensive backends, high-speed frontends, and automated pipelines designed to handle real loads and drive real revenue from day one.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <TickerSection />
    </>
  );
}
