"use client"

import { motion } from "framer-motion"
import React, {
  useState,
  useRef,
  useEffect,
  createContext,
  useContext,
} from "react"
import confetti from "canvas-confetti"
import { Check, Star as LucideStar } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { openContactModal } from "@/components/ui/demo"
import { useIntake } from "@/context/IntakeContext"

export function useMediaQuery(query: string) {
  const [value, setValue] = useState(false)

  useEffect(() => {
    function onChange(event: MediaQueryListEvent) {
      setValue(event.matches)
    }

    const result = matchMedia(query)
    result.addEventListener("change", onChange)
    setValue(result.matches)

    return () => result.removeEventListener("change", onChange)
  }, [query])

  return value
}

export interface PricingPlan {
  name: string
  /** Starting Nairobi / local price (KES) */
  localPrice: number
  /** Starting international price (USD) */
  internationalPrice: number
  localRange: string
  internationalRange: string
  period: string
  features: string[]
  description: string
  buttonText: string
  isPopular?: boolean
  /** Show "From" before the animated amount */
  pricePrefix?: string
  /** Currency format: project vs hourly */
  billingHintLocal?: string
  billingHintIntl?: string
}

interface PricingSectionProps {
  plans: PricingPlan[]
  title?: string
  description?: string
}

const PricingContext = createContext<{
  isLocal: boolean
  setIsLocal: (value: boolean) => void
}>({
  isLocal: true,
  setIsLocal: () => {},
})

export function PricingSection({
  plans,
  title = "Service Pricing",
  description = "Clear starting rates for Nairobi and international engagements. Final scope is confirmed after a short technical consult.",
}: PricingSectionProps) {
  const [isLocal, setIsLocal] = useState(true)

  return (
    <PricingContext.Provider value={{ isLocal, setIsLocal }}>
      <div className="relative w-full overflow-x-clip bg-[#fdfdfd] py-12 sm:py-16 md:py-20">
        <div className="relative z-10 container mx-auto max-w-[1200px] px-4 sm:px-6 md:px-8">
          <div className="mx-auto mb-8 max-w-3xl space-y-3 text-center sm:mb-12 sm:space-y-4">
            <h2 className="font-serif-editorial text-[32px] sm:text-[44px] font-[450] leading-tight tracking-[-0.04em] text-[#111111]">
              {title}
            </h2>
            <p className="whitespace-pre-line text-sm text-[#4a4a4a] sm:text-base">
              {description}
            </p>
          </div>
          <PricingToggle />
          <div className="mt-8 grid grid-cols-1 items-stretch gap-6 sm:mt-12 sm:gap-8 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan, index) => (
              <PricingCard key={plan.name} plan={plan} index={index} />
            ))}
          </div>
        </div>
      </div>
    </PricingContext.Provider>
  )
}

function PricingToggle() {
  const { isLocal, setIsLocal } = useContext(PricingContext)
  const confettiRef = useRef<HTMLDivElement>(null)
  const localBtnRef = useRef<HTMLButtonElement>(null)
  const intlBtnRef = useRef<HTMLButtonElement>(null)
  const [pillStyle, setPillStyle] = useState<React.CSSProperties>({})

  useEffect(() => {
    const syncPill = () => {
      const btnRef = isLocal ? localBtnRef : intlBtnRef
      if (btnRef.current) {
        setPillStyle({
          width: btnRef.current.offsetWidth,
          transform: `translateX(${btnRef.current.offsetLeft}px)`,
        })
      }
    }
    syncPill()
    window.addEventListener("resize", syncPill)
    return () => window.removeEventListener("resize", syncPill)
  }, [isLocal])

  const handleToggle = (local: boolean) => {
    if (isLocal === local) return
    setIsLocal(local)

    if (!local && intlBtnRef.current) {
      const rect = intlBtnRef.current.getBoundingClientRect()
      const originX = (rect.left + rect.width / 2) / window.innerWidth
      const originY = (rect.top + rect.height / 2) / window.innerHeight

      confetti({
        particleCount: 80,
        spread: 80,
        origin: { x: originX, y: originY },
        colors: ["#d0fe16", "#8db000", "#ffffff"],
        ticks: 300,
        gravity: 1.2,
        decay: 0.94,
        startVelocity: 30,
      })
    }
  }

  return (
    <div className="flex justify-center">
      <div
        ref={confettiRef}
        className="relative flex w-full max-w-[min(100%,420px)] items-center rounded-full border border-[#e6e8e2] bg-[#f4f5f2] p-1 sm:w-fit"
      >
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full bg-[#1b1b1b] p-1"
          style={pillStyle}
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
        <button
          ref={localBtnRef}
          type="button"
          onClick={() => handleToggle(true)}
          className={cn(
            "relative z-10 flex-1 rounded-full px-3 py-2 text-xs font-medium transition-colors sm:flex-none sm:px-6 sm:text-sm cursor-pointer",
            isLocal ? "text-white" : "text-[#5c5c5c] hover:text-[#111111]",
          )}
        >
          Local
          <span className={cn(isLocal ? "text-white/75" : "")}> (KES)</span>
        </button>
        <button
          ref={intlBtnRef}
          type="button"
          onClick={() => handleToggle(false)}
          className={cn(
            "relative z-10 flex-1 rounded-full px-3 py-2 text-xs font-medium transition-colors sm:flex-none sm:px-6 sm:text-sm cursor-pointer",
            !isLocal ? "text-white" : "text-[#5c5c5c] hover:text-[#111111]",
          )}
        >
          Intl
          <span className={cn(!isLocal ? "text-white/75" : "")}> (USD)</span>
        </button>
      </div>
    </div>
  )
}

function PricingCard({ plan, index }: { plan: PricingPlan; index: number }) {
  const { isLocal } = useContext(PricingContext)
  const { isClosed } = useIntake()
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const amount = isLocal ? plan.localPrice : plan.internationalPrice
  const range = isLocal ? plan.localRange : plan.internationalRange
  const billingHint = isLocal
    ? plan.billingHintLocal ?? "Nairobi / East Africa rate"
    : plan.billingHintIntl ?? "International rate"

  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      whileInView={{
        y: plan.isPopular && isDesktop ? -20 : 0,
        opacity: 1,
      }}
      viewport={{ once: true }}
      transition={{
        duration: 0.6,
        type: "spring",
        stiffness: 100,
        damping: 20,
        delay: index * 0.1,
      }}
      className={cn(
        "relative flex flex-col rounded-[24px] p-5 sm:p-8 transition-shadow",
        plan.isPopular
          ? "border-2 border-[#627e4a] bg-white shadow-[0_18px_48px_-24px_rgba(98,126,74,0.32)]"
          : "border border-[#e6e8e2] bg-[#fafafa] shadow-[0_8px_24px_-18px_rgba(20,30,40,0.12)]",
      )}
    >
      {plan.isPopular && (
        <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
          <div className="flex items-center gap-1.5 rounded-full bg-[#1b1b1b] px-3 py-1.5 sm:px-4 shadow-sm">
            <LucideStar className="h-3.5 w-3.5 fill-current text-[#d0fe16]" />
            <span className="text-xs font-semibold text-white sm:text-sm">Most Booked</span>
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col text-center">
        <h3 className="font-serif-editorial text-2xl font-[450] text-[#111111]">{plan.name}</h3>
        <p className="mt-2 text-sm text-[#525252]">{plan.description}</p>
        <div className="mt-5 flex flex-wrap items-baseline justify-center gap-x-1 sm:mt-6">
          {(plan.pricePrefix ?? "From") && (
            <span className="mr-1 text-sm font-medium text-[#6b7280]">
              {plan.pricePrefix ?? "From"}
            </span>
          )}
          <span className="text-3xl font-semibold tracking-tight text-[#111111] sm:text-4xl md:text-[42px] tabular-nums">
            {isLocal ? `KES ${amount.toLocaleString()}` : `$${amount.toLocaleString()}`}
          </span>
          <span className="text-sm font-medium leading-6 text-[#6b7280]">
            / {plan.period}
          </span>
        </div>
        <p className="mt-2 text-xs text-[#6b7280]">{range}</p>
        <p className="mt-1 font-mono-editorial text-[11px] font-medium text-[#5a7536]">{billingHint}</p>

        <ul
          role="list"
          className="mt-8 space-y-3 text-left text-sm leading-6 text-[#3c3c3c]"
        >
          {plan.features.map((feature) => (
            <li key={feature} className="flex gap-x-3">
              <Check
                className="h-6 w-5 flex-none text-[#5a7536]"
                aria-hidden="true"
              />
              {feature}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-8">
          <button
            type="button"
            disabled={isClosed}
            onClick={() => !isClosed && openContactModal()}
            className={cn(
              buttonVariants({
                variant: plan.isPopular ? "default" : "outline",
                size: "lg",
              }),
              "w-full rounded-[10px]",
              isClosed
                ? "cursor-not-allowed border-[#e2e5dd] bg-[#f1f2ee] text-[#9c9c9c] hover:bg-[#f1f2ee] hover:text-[#9c9c9c] shadow-none"
                : plan.isPopular
                  ? "bg-[#1e1e1e] text-white hover:bg-[#111111] cursor-pointer"
                  : "border-[#d8dcd2] bg-white text-[#141414] hover:bg-[#1e1e1e] hover:text-white cursor-pointer",
            )}
          >
            {isClosed ? "REGISTRATIONS CLOSED" : plan.buttonText}
          </button>
        </div>
      </div>
    </motion.div>
  )
}

export const tedoraPricingPlans: PricingPlan[] = [
  {
    name: "High-Converting Web Design",
    localPrice: 60000,
    internationalPrice: 600,
    localRange: "Range: KES 60k – 180k",
    internationalRange: "Range: $600 – $1,800",
    period: "project",
    description:
      "SMEs & brands needing custom UI/UX, responsive design, CMS, SEO, and basic integrations.",
    features: [
      "Custom UI/UX & responsive layouts",
      "CMS setup and content structure",
      "SEO foundations",
      "Basic third-party integrations",
    ],
    buttonText: "Request Web Quote",
    pricePrefix: "From",
  },
  {
    name: "Full-Stack Apps & SaaS MVPs",
    localPrice: 250000,
    internationalPrice: 2500,
    localRange: "Range: KES 250k – 800k",
    internationalRange: "Range: $2,500 – $7,500",
    period: "project",
    description:
      "Startups & growing businesses needing auth, admin dashboards, databases, and M-Pesa / Stripe APIs.",
    features: [
      "User auth & admin dashboards",
      "Database-backed product flows",
      "M-Pesa (Daraja) / Stripe payments",
      "Production-ready MVP delivery",
    ],
    buttonText: "Start MVP Sprint",
    isPopular: true,
    pricePrefix: "From",
  },
  {
    name: "Cross-Platform Mobile Apps",
    localPrice: 350000,
    internationalPrice: 3500,
    localRange: "Range: KES 350k – 1.2M",
    internationalRange: "Range: $3,500 – $10,000",
    period: "project",
    description:
      "Flutter or React Native apps with push notifications, backend APIs, payments, and store deployment.",
    features: [
      "Flutter or React Native builds",
      "Push notifications & API layer",
      "Payments integration",
      "Play Store / App Store deployment",
    ],
    buttonText: "Discuss Mobile Build",
    pricePrefix: "From",
  },
  {
    name: "Enterprise Systems",
    localPrice: 1200000,
    internationalPrice: 10000,
    localRange: "Custom quote · from KES 1.2M+",
    internationalRange: "Custom quote · from $10,000+",
    period: "engagement",
    description:
      "Corporates & NGOs needing ERP/CRM integrations, multi-tenant architecture, security, and scalable cloud infra.",
    features: [
      "ERP / CRM integrations",
      "Multi-tenant architecture",
      "Hardened security posture",
      "Scalable cloud infrastructure",
    ],
    buttonText: "Request Custom Quote",
    pricePrefix: "From",
  },
  {
    name: "Retainer / Tech Consulting",
    localPrice: 5000,
    internationalPrice: 35,
    localRange: "KES 5,000 – 10,000 / hr · or KES 120k+/mo",
    internationalRange: "$35 – $65 / hr · or $2,000+/mo",
    period: "hr",
    description:
      "Ongoing feature sprints, DevOps, system audits, or fractional lead engineering.",
    features: [
      "Feature sprints on retainer",
      "DevOps & reliability support",
      "Architecture & system audits",
      "Fractional lead engineering",
    ],
    buttonText: "Book Consulting Call",
    pricePrefix: "From",
    billingHintLocal: "Hourly or monthly retainer",
    billingHintIntl: "Hourly or monthly retainer",
  },
]
