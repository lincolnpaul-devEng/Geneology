import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

const CAPABILITIES = [
  {
    tag: "01 · Storage & Query",
    title: "Data-Intensive Architecture",
    image: "/dataint.png",
    alt: "Data-Intensive Architecture",
    description:
      "Design for concurrency, durable storage, and query patterns that keep products fast when traffic and data volume climb — not just when demos look good.",
  },
  {
    tag: "02 · Full-Stack",
    title: "Custom Web & Mobile Platforms",
    image: "/webmobile.png",
    alt: "Custom Web & Mobile Platforms",
    description:
      "Full-stack web applications and cross-platform mobile apps built with React, Next.js, and TypeScript, engineered for speed, security, and seamless production scalability.",
  },
  {
    tag: "03 · Autonomous Workflows",
    title: "AI & WhatsApp Automation",
    image: "/whatsappauto.png",
    alt: "AI & WhatsApp Automation",
    description:
      "Intelligent AI agents and official WhatsApp Business API integrations that automate complex client workflows, qualify inbound leads 24/7, and sync directly with your internal production databases.",
  },
  {
    tag: "04 · Transactional Systems",
    title: "FinTech & SACCO Core Systems",
    image: "/fintech.png",
    alt: "FinTech & SACCO Core Systems",
    description:
      "Transactional cores for SACCOs and fintech: ledgers, auth, compliance-minded data handling, and APIs built for real money movement — not prototype happy paths.",
  },
  {
    tag: "05 · Execution Model",
    title: "Principal-Led Delivery & Speed",
    image: "/solodev.png",
    alt: "Principal-Led Delivery & Speed",
    description:
      "One principal engineer from architecture through deploy — no agency handoffs, no junior relay, and no weeks lost translating decisions across layers.",
  },
  {
    tag: "06 · Reliability",
    title: "Production SLA & Bug Audits",
    image: "/productionsla.png",
    alt: "Production SLA & Bug Audits",
    description:
      "Hardening, observability, and bug audits that protect uptime after launch — so production stays calm when users, payments, and integrations get loud.",
  },
] as const;

export function CapabilitiesSection() {
  const { isClosed } = useIntake();

  return (
    <section className="w-full px-4 sm:px-8 py-12 sm:py-16 bg-[#fdfdfd]">
      <div className="max-w-[1200px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => (
            <article
              key={cap.title}
              className="group flex flex-col rounded-[24px] bg-[#fafafa] border border-[#ececec] overflow-hidden shadow-[0_8px_24px_-18px_rgba(20,30,40,0.18)] transition-all duration-200 hover:border-[#d5ddd0] hover:bg-white"
            >
              <div className="relative w-full aspect-[1.39/1] overflow-hidden bg-[#f1f3ee] border-b border-[#ececec]">
                <img
                  decoding="auto"
                  loading="lazy"
                  src={cap.image}
                  alt={cap.alt}
                  className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#fafafa] to-transparent group-hover:from-white transition-colors"
                  aria-hidden="true"
                />
              </div>

              <div className="p-6 flex flex-col flex-1 gap-2.5">
                <span className="font-mono-editorial text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#627e4a]">
                  {cap.tag}
                </span>
                <h2 className="font-serif-editorial text-[26px] leading-[1.12] font-[450] text-[#111111] m-0">
                  {cap.title}
                </h2>
                <p className="text-[14px] leading-[1.6] text-[#4a4a4a] m-0">
                  {cap.description}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Section CTA + Countdown */}
        <div className="mt-12 flex flex-col items-center gap-3.5 text-center">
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
              <span>START YOUR PROJECT</span>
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
