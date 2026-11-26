"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { openContactModal } from "@/components/ui/demo";
import { useIntake } from "@/context/IntakeContext";

export interface PricingPlan {
  name: string;
  /** Formatted local / East Africa price */
  localPrice: string;
  /** Optional former local price shown struck-through */
  localOriginalPrice?: string;
  /** Formatted international price */
  internationalPrice: string;
  /** Optional former international price shown struck-through */
  internationalOriginalPrice?: string;
  /** Optional billing cadence suffix (e.g. "/hr", "/mo") */
  priceSuffix?: string;
  /** Concise audience descriptor shown directly below the price */
  audience: string;
  /** Optional subtle scope note */
  localRange?: string;
  internationalRange?: string;
  features: string[];
  buttonText: string;
}

export const tedoraPricingPlans: PricingPlan[] = [
  {
    name: "Web Platforms",
    localOriginalPrice: "KES 60,000",
    localPrice: "KES 30,000 – 50,000",
    internationalPrice: "$600",
    localRange: "Current rate: KES 30k – 50k",
    internationalRange: "Typical scope: $600 – $1,800",
    audience: "for SMEs & brands launching conversion-ready sites.",
    features: [
      "Custom UI/UX & responsive build",
      "CMS setup & structured content",
      "Technical SEO & Core Web Vitals",
      "WhatsApp, forms & analytics wiring",
    ],
    buttonText: "Request Web Quote",
  },
  {
    name: "SaaS & Mobile Apps",
    localPrice: "KES 250,000",
    internationalPrice: "$2,500",
    localRange: "Typical scope: KES 250k – 1.2M",
    internationalRange: "Typical scope: $2,500 – $10,000",
    audience: "for startups shipping full-stack web or Flutter apps.",
    features: [
      "Web, Flutter & React Native builds",
      "Auth, roles & custom admin dashboards",
      "PostgreSQL / Supabase data core",
      "M-Pesa (Daraja) & Stripe payments",
      "Play Store, App Store & cloud deploy",
    ],
    buttonText: "Start MVP Sprint",
  },
  {
    name: "Enterprise Systems",
    localPrice: "from KES 1.2M",
    internationalPrice: "from $10,000",
    localRange: "Custom scoped engagement",
    internationalRange: "Custom scoped engagement",
    audience: "for corporates, NGOs & SACCOs scaling without limits.",
    features: [
      "SACCO, FinTech & ERP/CRM cores",
      "Multi-tenant high-concurrency backend",
      "Kenya DPA & security hardening",
      "WhatsApp Business API & AI agents",
      "Dedicated principal architect & SLA",
    ],
    buttonText: "Request Custom Quote",
  },
];

export const tedoraOngoingPlans: PricingPlan[] = [
  {
    name: "Technical Audit",
    localPrice: "KES 5,000",
    internationalPrice: "$35",
    priceSuffix: "/hr",
    audience: "for architecture reviews & triage.",
    features: [
      "Codebase & schema audit",
      "Performance bottleneck triage",
      "Security & auth review",
      "Written remediation roadmap",
    ],
    buttonText: "Book Audit",
  },
  {
    name: "Care & Hosting SLA",
    localPrice: "KES 25,000",
    internationalPrice: "$250",
    priceSuffix: "/mo",
    audience: "for keeping production fast & online.",
    features: [
      "Managed cloud & DB backups",
      "99.9% uptime monitoring",
      "Security & dependency patches",
      "Priority incident response",
    ],
    buttonText: "Activate SLA",
  },
  {
    name: "Engineering Retainer",
    localPrice: "KES 120,000",
    internationalPrice: "$2,000",
    priceSuffix: "/mo",
    audience: "for continuous shipping & DevOps.",
    features: [
      "Dedicated monthly sprint hours",
      "New features & API integrations",
      "CI/CD & DevOps reliability",
      "Direct Slack / WhatsApp access",
    ],
    buttonText: "Reserve Retainer",
  },
  {
    name: "Research & VC Advisory",
    localPrice: "KES 85,000",
    internationalPrice: "$1,200",
    priceSuffix: "/mo",
    audience: "for product positioning & investor growth.",
    features: [
      "Technical & market research",
      "Product GTM & marketing strategy",
      "Investor & VC pitch readiness",
      "Direct partner & VC outreach",
    ],
    buttonText: "Engage Advisory",
  },
];

interface PricingSectionProps {
  projectPlans?: PricingPlan[];
  ongoingPlans?: PricingPlan[];
}

function PricingCard({
  plan,
  isLocal,
  variant,
}: {
  plan: PricingPlan;
  isLocal: boolean;
  variant: "dark" | "sage";
}) {
  const { isClosed } = useIntake();
  const price = isLocal ? plan.localPrice : plan.internationalPrice;
  const originalPrice = isLocal
    ? plan.localOriginalPrice
    : plan.internationalOriginalPrice;
  const scopeNote = isLocal ? plan.localRange : plan.internationalRange;
  const isDark = variant === "dark";

  return (
    <article
      className={cn(
        "rounded-[22px] flex flex-col text-left transition-colors duration-200",
        isDark
          ? "bg-[#141712] border border-black/15 hover:border-[#d0fe16]/45 shadow-[0_18px_44px_-28px_rgba(12,16,12,0.42)] p-7 sm:p-8 min-h-[410px]"
          : "bg-[#4e5b44] border border-black/10 hover:border-[#627e4a] shadow-[0_16px_40px_-26px_rgba(40,52,32,0.35)] p-6 sm:p-7 min-h-[350px]",
      )}
    >
      <div>
        <h3
          className={cn(
            "font-normal tracking-[-0.03em] leading-[1.12] m-0",
            isDark
              ? "text-[26px] sm:text-[28px] text-[#a5ae9d]"
              : "text-[20px] sm:text-[21px] text-white/80",
          )}
        >
          {plan.name}
        </h3>

        {originalPrice && (
          <del className="mt-1.5 block text-[15px] sm:text-[16px] font-normal tracking-[-0.02em] text-[#8b9384] line-through decoration-[#d0fe16]/85 decoration-[1.5px] tabular-nums">
            {originalPrice}
          </del>
        )}

        <div
          data-testid="plan-price"
          className={cn(
            "font-medium tracking-[-0.03em] leading-[1.12] text-white tabular-nums",
            originalPrice ? "mt-0.5" : "mt-1.5",
            isDark
              ? price.includes("–")
                ? "text-[25px] sm:text-[28px]"
                : "text-[30px] sm:text-[34px]"
              : "text-[28px] sm:text-[32px]",
          )}
        >
          <span>{price}</span>
          {plan.priceSuffix && (
            <span className="text-[15px] font-normal text-white/80 ml-0.5">
              {plan.priceSuffix}
            </span>
          )}
        </div>

        <p
          className={cn(
            "mt-1.5 leading-[1.45] m-0",
            isDark ? "text-[12.5px] text-[#838c7c]" : "text-[12px] text-white/75",
          )}
        >
          {plan.audience}
        </p>

        {scopeNote && (
          <p className="mt-1 font-mono-editorial text-[10.5px] text-[#a5bd6f]/90 m-0">
            {scopeNote}
          </p>
        )}
      </div>

      <ul
        role="list"
        className={cn(
          "list-none p-0 m-0",
          isDark
            ? "mt-7 space-y-3 text-[13.5px] leading-[1.45] text-[#e6eae2]"
            : "mt-6 space-y-2.5 text-[13px] leading-[1.45] text-white/95",
        )}
      >
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5">
            <Check
              className={cn(
                "shrink-0 text-[#d0fe16] mt-0.5",
                isDark ? "h-4 w-4" : "h-3.5 w-3.5",
              )}
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className={cn("mt-auto", isDark ? "pt-10" : "pt-9")}>
        <button
          type="button"
          disabled={isClosed}
          onClick={() => !isClosed && openContactModal()}
          className={cn(
            "w-full rounded-[10px] font-medium inline-flex items-center justify-center gap-2 transition-colors",
            isDark ? "h-[44px] text-[13px]" : "h-[42px] text-[12.5px]",
            isClosed
              ? "bg-white/[0.06] text-white/45 cursor-not-allowed"
              : isDark
                ? "bg-white/[0.09] hover:bg-white/[0.17] text-white cursor-pointer"
                : "bg-white/[0.16] hover:bg-white/[0.25] text-white cursor-pointer",
          )}
        >
          <span>{isClosed ? "Registrations Closed" : plan.buttonText}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function PricingSection({
  projectPlans = tedoraPricingPlans,
  ongoingPlans = tedoraOngoingPlans,
}: PricingSectionProps) {
  const [isLocal, setIsLocal] = useState(true);

  return (
    <section className="w-full bg-[#fdfdfd] px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="max-w-[1200px] mx-auto">
        {/* Band 1: 
Build yourself or hire an expert. + currency toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7 sm:mb-9">
          <h2 className="text-[28px] sm:text-[36px] font-medium tracking-[-0.03em] leading-[1.1] text-[#111111] m-0">
            
Build yourself or hire an expert.
          </h2>

          <div
            role="group"
            aria-label="Currency selector"
            className="inline-flex items-center rounded-full border border-[#e2e5dd] bg-[#f3f4f0] p-1 w-fit"
          >
            <button
              type="button"
              onClick={() => setIsLocal(true)}
              aria-pressed={isLocal}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs sm:text-[13px] transition-colors cursor-pointer",
                isLocal
                  ? "bg-[#1b1b1b] text-white font-semibold shadow-xs"
                  : "text-[#525252] hover:text-[#111111] font-medium",
              )}
            >
              Local (KES)
            </button>
            <button
              type="button"
              onClick={() => setIsLocal(false)}
              aria-pressed={!isLocal}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs sm:text-[13px] transition-colors cursor-pointer",
                !isLocal
                  ? "bg-[#1b1b1b] text-white font-semibold shadow-xs"
                  : "text-[#525252] hover:text-[#111111] font-medium",
              )}
            >
              Intl (USD)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
          {projectPlans.map((plan) => (
            <PricingCard
              key={plan.name}
              plan={plan}
              isLocal={isLocal}
              variant="dark"
            />
          ))}
        </div>

        {/* Band 2: Ongoing retainers, SLA, audit & research */}
        <div id="ongoing-plans" className="mt-14 sm:mt-20">
          <h2 className="text-[28px] sm:text-[36px] font-medium tracking-[-0.03em] leading-[1.1] text-[#111111] m-0 mb-7 sm:mb-9">
            Retainers, research &amp; advisory.
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {ongoingPlans.map((plan) => (
              <PricingCard
                key={plan.name}
                plan={plan}
                isLocal={isLocal}
                variant="sage"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
