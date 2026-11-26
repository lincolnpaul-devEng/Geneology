import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  FileCode2,
  GitBranch,
  HardDrive,
  Layers,
  Lock,
  Rocket,
  Server,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Workflow,
  Zap,
} from "lucide-react";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

const PHASES = [
  {
    number: "01",
    title: "Architecture, Discovery & Threat Modeling",
    phaseLabel: "PHASE 01",
    weekLabel: "WEEK 1",
    items: [
      {
        Icon: Compass,
        text: "Define system boundaries, domain model entities, and secure API contracts before writing code.",
      },
      {
        Icon: ShieldAlert,
        text: "Map threat surfaces, auth boundaries, and failure modes so engineering starts on solid ground.",
      },
      {
        Icon: Layers,
        text: "Prioritize the delivery roadmap around business-critical paths, not vanity features.",
      },
    ],
  },
  {
    number: "02",
    title: "Schema Design & Data-Intensive Engineering",
    phaseLabel: "PHASE 02",
    weekLabel: "WEEK 2",
    items: [
      {
        Icon: Database,
        text: "Model entities, indexes, and write/read paths for data that must stay consistent under load.",
      },
      {
        Icon: HardDrive,
        text: "Choose storage and caching strategies that match how the product actually grows.",
      },
      {
        Icon: FileCode2,
        text: "Document schemas and contracts so frontend, mobile, and backend stay aligned.",
      },
    ],
  },
  {
    number: "03",
    title: "Core Engine & Resilient API Development",
    phaseLabel: "PHASE 03",
    weekLabel: "WEEK 3",
    items: [
      {
        Icon: Server,
        text: "Ship resilient APIs with clear contracts, retries, and idempotent writes where money or state matters.",
      },
      {
        Icon: Activity,
        text: "Wire core domain services with observability from day one — logs, metrics, and traceable failures.",
      },
      {
        Icon: Workflow,
        text: "Iterate in short cycles with production-ready increments, not throwaway prototypes.",
      },
    ],
  },
  {
    number: "04",
    title: "Security Hardening, Penetration Testing & QA",
    phaseLabel: "PHASE 04",
    weekLabel: "WEEK 4",
    items: [
      {
        Icon: Lock,
        text: "Audit API endpoints, access controls, and rate limits to prevent data leaks before launch.",
      },
      {
        Icon: ShieldCheck,
        text: "Run security reviews, auth checks, and regression QA before anything sensitive ships.",
      },
      {
        Icon: Zap,
        text: "Pressure-test edge cases, concurrency bugs, and permission gaps that demos never catch.",
      },
    ],
  },
  {
    number: "05",
    title: "Production Deployment, CI/CD & Scale",
    phaseLabel: "PHASE 05",
    weekLabel: "LAUNCH & HANDOFF",
    items: [
      {
        Icon: GitBranch,
        text: "Stand up CI/CD, environments, and release gates so deploys stay boring and repeatable.",
      },
      {
        Icon: TrendingUp,
        text: "Tune for scale: caching, queues, and capacity so traffic spikes do not become outages.",
      },
      {
        Icon: Rocket,
        text: "Hand over runbooks, ownership, and next-iteration priorities so the system stays operable.",
      },
    ],
  },
] as const;

export function BlueprintSection() {
  const { isClosed } = useIntake();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 12);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 12);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const handleScroll = (direction: -1 | 1) => {
    scrollContainerRef.current?.scrollBy({
      left: direction * 392,
      behavior: "smooth",
    });
  };

  return (
    <section className="w-full px-4 sm:px-8 py-12 sm:py-16 bg-[#fdfdfd]">
      <div className="max-w-[1320px] mx-auto relative">
        {/* Scroll controls */}
        <div className="flex items-center justify-between mb-6 px-1">
          <p className="font-mono-editorial text-[11px] uppercase tracking-[0.08em] text-[#627e4a] m-0">
            5-Phase Sprint Cadence · Swipe or use controls
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous phase"
              onClick={() => handleScroll(-1)}
              disabled={!canScrollLeft}
              className={`w-10 h-10 rounded-full border border-[#e2e5dd] flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                canScrollLeft
                  ? "bg-white text-[#141414] hover:bg-[#1b1b1b] hover:text-white shadow-xs"
                  : "bg-[#f4f5f2] text-[#b4b8af] cursor-not-allowed"
              }`}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next phase"
              onClick={() => handleScroll(1)}
              disabled={!canScrollRight}
              className={`w-10 h-10 rounded-full border border-[#e2e5dd] flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                canScrollRight
                  ? "bg-white text-[#141414] hover:bg-[#1b1b1b] hover:text-white shadow-xs"
                  : "bg-[#f4f5f2] text-[#b4b8af] cursor-not-allowed"
              }`}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Horizontal phase rail */}
        <div
          ref={scrollContainerRef}
          className="flex gap-5 overflow-x-auto overscroll-x-contain pb-4 snap-x snap-mandatory"
          style={{ scrollbarWidth: "none" }}
        >
          {PHASES.map((phase) => (
            <article
              key={phase.number}
              className="snap-start shrink-0 w-[84vw] sm:w-[372px] rounded-[24px] bg-[#fafafa] border border-[#e6e8e2] p-6 sm:p-7 flex flex-col justify-between shadow-[0_12px_32px_-24px_rgba(20,30,40,0.16)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3 pb-5 border-b border-[#ececec]">
                  <span className="font-serif-editorial text-[64px] leading-[0.9] font-[450] text-[#627e4a]">
                    {phase.number}
                  </span>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="font-mono-editorial text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[#eef3e6] text-[#4d6b28]">
                      {phase.phaseLabel}
                    </span>
                    <span className="font-mono-editorial text-[10px] text-[#6b7280]">
                      {phase.weekLabel}
                    </span>
                  </div>
                </div>

                <h2 className="font-serif-editorial mt-5 text-[24px] leading-[1.15] font-[450] text-[#111111]">
                  {phase.title}
                </h2>

                <div className="mt-5 space-y-3">
                  {phase.items.map(({ Icon, text }) => (
                    <div
                      key={text}
                      className="rounded-[12px] bg-white border border-[#ececec] p-3.5 flex items-start gap-3"
                    >
                      <span className="w-7 h-7 rounded-[7px] bg-[#eef3e6] text-[#4d6b28] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon size={15} strokeWidth={1.9} />
                      </span>
                      <p className="text-[13px] leading-[1.5] text-[#3c3c3c] m-0">
                        {text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* CTA + Countdown */}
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
              <span>SCHEDULE CONSULTATION</span>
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
