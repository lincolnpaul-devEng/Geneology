import { Clock, Code2, MapPin } from "lucide-react";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

const DETAIL_ITEMS = [
  {
    label: "WHAT",
    Icon: Code2,
    description:
      "High-Impact Software Engineering & Principal Technical Advisory for ambitious startups and enterprise organizations looking to build, scale, or modernize mission-critical systems.",
  },
  {
    label: "WHEN",
    Icon: Clock,
    description:
      "Immediate Client Project Intake Open (Q4 2026 / Q1 2027). Projects run in agile 2-to-4 week delivery cycles with guaranteed milestones and clear deliverables.",
  },
  {
    label: "WHERE",
    Icon: MapPin,
    description:
      "Delivered Globally & In-Person across Nairobi, Kenya. Full asynchronous communication via Slack/WhatsApp with weekly architecture reviews.",
  },
] as const;

export function DetailsSection() {
  const { isClosed } = useIntake();

  return (
    <section className="w-full px-4 sm:px-8 py-12 sm:py-16 bg-[#fdfdfd]">
      <div className="max-w-[1200px] mx-auto rounded-[28px] border border-[#e6e8e2] bg-[#fafafa] px-6 sm:px-10 py-10 sm:py-14">
        <div className="text-center max-w-[600px] mx-auto mb-10">
          <span className="font-mono-editorial text-[11px] font-medium uppercase tracking-[0.12em] text-[#627e4a]">
            Engagement Model
          </span>
          <h2 className="font-serif-editorial mt-2 text-[34px] sm:text-[44px] leading-[1.08] font-[450] text-[#111111]">
            All The Details
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {DETAIL_ITEMS.map(({ label, Icon, description }) => (
            <div
              key={label}
              className="rounded-[20px] bg-white border border-[#ececec] p-6 sm:p-7 flex flex-col gap-4 shadow-[0_6px_20px_-16px_rgba(20,30,40,0.14)]"
            >
              <div className="w-11 h-11 rounded-full bg-[#eef3e6] text-[#4d6b28] flex items-center justify-center">
                <Icon size={20} strokeWidth={1.8} />
              </div>
              <h3 className="font-serif-editorial text-[26px] leading-none font-[450] text-[#111111] m-0">
                {label}
              </h3>
              <p className="text-[14.5px] leading-[1.6] text-[#4a4a4a] m-0">
                {description}
              </p>
            </div>
          ))}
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
