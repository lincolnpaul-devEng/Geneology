import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function PhilosophySection() {
  const { isClosed } = useIntake();

  return (
    <section className="w-full px-4 sm:px-8 pt-12 pb-6 bg-[#fdfdfd]">
      <div className="max-w-[1200px] mx-auto rounded-[28px] bg-[#fafafa] border border-[#e6e8e2] p-6 sm:p-10 shadow-[0_12px_36px_-26px_rgba(20,30,40,0.16)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 rounded-[20px] overflow-hidden border border-[#ececec] bg-white aspect-[1.24/1]">
            <img
              decoding="auto"
              loading="lazy"
              width="2684"
              height="2160"
              src="/dev2.png"
              alt="Man working on laptop in dimly lit office"
              className="w-full h-full object-cover object-center"
            />
          </div>

          <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#ececec] p-6 sm:p-9 space-y-5">
            <span className="font-mono-editorial text-[11px] font-medium uppercase tracking-[0.1em] text-[#627e4a]">
              Principal Ownership
            </span>
            <p className="text-[16px] sm:text-[18px] leading-[1.65] text-[#262626] m-0">
              At{" "}
              <strong className="font-semibold text-[#4d6b28]">
                Tedora Limited
              </strong>
              , we eliminate bloated agency hierarchies, junior-developer handoffs, and endless scope creep. You get direct access to a{" "}
              <strong className="font-semibold text-[#4d6b28]">
                principal software engineer
              </strong>{" "}
              who delivers high-performance web applications with founder-led velocity and enterprise-grade reliability.
            </p>
            <p className="text-[16px] sm:text-[18px] leading-[1.65] text-[#3c3c3c] m-0">
              Tedora Limited operates with founder-led velocity backed by principal-level computer science expertise, research consulting, and direct product-growth strategy. When you work with us, the engineer who designs the architecture is the engineer who writes and deploys the code.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center gap-3.5 text-center">
          {isClosed ? (
            <div className="h-[52px] px-7 rounded-[10px] bg-[#1e1e1e]/75 text-white/65 border border-black/10 inline-flex items-center justify-center gap-2.5 text-[14px] font-medium cursor-not-allowed select-none">
              <TedoraLogo width={18} height={18} color="rgba(255,255,255,0.55)" />
              <span>REGISTRATIONS CLOSED</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openContactModal()}
              className="h-[52px] px-8 rounded-[10px] bg-[#1e1e1e] hover:bg-[#111111] text-white inline-flex items-center justify-center gap-2.5 text-[14px] font-medium cursor-pointer shadow-[0_8px_24px_rgba(0,0,0,0.14)] transition-all hover:-translate-y-0.5"
            >
              <TedoraLogo width={18} height={18} color="#d0fe16" />
              <span>SCHEDULE PROJECT STRATEGY</span>
            </button>
          )}

          <div className="flex flex-col items-center gap-1">
            {!isClosed && (
              <span className="font-mono-editorial text-[10px] font-semibold tracking-[0.06em] uppercase text-[#5a7536]">
                NEXT OPENING IN:
              </span>
            )}
            <OpeningCountdown />
          </div>
        </div>
      </div>
    </section>
  );
}
