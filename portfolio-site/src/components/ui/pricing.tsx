"use client"

import { motion, useSpring } from "framer-motion"
import React, {
  useState,
  useRef,
  useEffect,
  createContext,
  useContext,
} from "react"
import confetti from "canvas-confetti"
import { Check, Star as LucideStar } from "lucide-react"
import NumberFlow from "@number-flow/react"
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

function Star({
  mousePosition,
  containerRef,
}: {
  mousePosition: { x: number | null; y: number | null }
  containerRef: React.RefObject<HTMLDivElement | null>
}) {
  const [initialPos] = useState({
    top: `${Math.random() * 100}%`,
    left: `${Math.random() * 100}%`,
  })

  const springConfig = { stiffness: 100, damping: 15, mass: 0.1 }
  const springX = useSpring(0, springConfig)
  const springY = useSpring(0, springConfig)

  useEffect(() => {
    if (
      !containerRef.current ||
      mousePosition.x === null ||
      mousePosition.y === null
    ) {
      springX.set(0)
      springY.set(0)
      return
    }

    const containerRect = containerRef.current.getBoundingClientRect()
    const starX =
      containerRect.left +
      (parseFloat(initialPos.left) / 100) * containerRect.width
    const starY =
      containerRect.top +
      (parseFloat(initialPos.top) / 100) * containerRect.height

    const deltaX = mousePosition.x - starX
    const deltaY = mousePosition.y - starY
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
    const radius = 600

    if (distance < radius) {
      const force = 1 - distance / radius
      springX.set(deltaX * force * 0.5)
      springY.set(deltaY * force * 0.5)
    } else {
      springX.set(0)
      springY.set(0)
    }
  }, [mousePosition, initialPos, containerRef, springX, springY])

  return (
    <motion.div
      className="absolute rounded-full bg-[#d0fe16]/70"
      style={{
        top: initialPos.top,
        left: initialPos.left,
        width: `${1 + Math.random() * 2}px`,
        height: `${1 + Math.random() * 2}px`,
        x: springX,
        y: springY,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0] }}
      transition={{
        duration: 2 + Math.random() * 3,
        repeat: Infinity,
        delay: Math.random() * 5,
      }}
    />
  )
}

function InteractiveStarfield({
  mousePosition,
  containerRef,
}: {
  mousePosition: { x: number | null; y: number | null }
  containerRef: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <div className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
      {Array.from({ length: 120 }).map((_, i) => (
        <Star
          key={`star-${i}`}
          mousePosition={mousePosition}
          containerRef={containerRef}
        />
      ))}
    </div>
  )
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
  const containerRef = useRef<HTMLDivElement>(null)
  const [mousePosition, setMousePosition] = useState<{
    x: number | null
    y: number | null
  }>({ x: null, y: null })

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    setMousePosition({ x: event.clientX, y: event.clientY })
  }

  return (
    <PricingContext.Provider value={{ isLocal, setIsLocal }}>
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setMousePosition({ x: null, y: null })}
        className="relative w-full overflow-x-clip bg-black py-14 sm:py-20 md:py-24"
      >
        <InteractiveStarfield
          mousePosition={mousePosition}
          containerRef={containerRef}
        />
        <div className="relative z-10 container mx-auto px-4 sm:px-5 md:px-6">
          <div className="mx-auto mb-8 max-w-3xl space-y-3 text-center sm:mb-12 sm:space-y-4">
            <h2 className="text-[1.7rem] font-bold leading-tight tracking-tighter text-white sm:text-4xl md:text-5xl">
              {title}
            </h2>
            <p className="whitespace-pre-line text-sm text-white/65 sm:text-base md:text-lg">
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
        className="relative flex w-full max-w-[min(100%,420px)] items-center rounded-full border border-white/10 bg-white/5 p-1 sm:w-fit"
      >
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full bg-[#d0fe16] p-1"
          style={pillStyle}
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
        <button
          ref={localBtnRef}
          type="button"
          onClick={() => handleToggle(true)}
          className={cn(
            "relative z-10 flex-1 rounded-full px-3 py-2 text-xs font-medium transition-colors sm:flex-none sm:px-6 sm:text-sm",
            isLocal ? "text-black" : "text-white/60 hover:text-white",
          )}
        >
          Local
          <span className={cn(isLocal ? "text-black/70" : "")}> (KES)</span>
        </button>
        <button
          ref={intlBtnRef}
          type="button"
          onClick={() => handleToggle(false)}
          className={cn(
            "relative z-10 flex-1 rounded-full px-3 py-2 text-xs font-medium transition-colors sm:flex-none sm:px-6 sm:text-sm",
            !isLocal ? "text-black" : "text-white/60 hover:text-white",
          )}
        >
          Intl
          <span className={cn(!isLocal ? "text-black/70" : "")}> (USD)</span>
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
        "relative flex flex-col rounded-2xl bg-white/[0.04] p-5 backdrop-blur-sm sm:p-8",
        plan.isPopular
          ? "border-2 border-[#d0fe16] shadow-[0_0_40px_-12px_rgba(208,254,22,0.45)]"
          : "border border-white/10",
      )}
    >
      {plan.isPopular && (
        <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
          <div className="flex items-center gap-1.5 rounded-full bg-[#d0fe16] px-3 py-1.5 sm:px-4">
            <LucideStar className="h-4 w-4 fill-current text-black" />
            <span className="text-xs font-semibold text-black sm:text-sm">Most Booked</span>
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col text-center">
        <h3 className="text-lg font-semibold text-white sm:text-xl">{plan.name}</h3>
        <p className="mt-2 text-sm text-white/60">{plan.description}</p>
        <div className="mt-5 flex flex-wrap items-baseline justify-center gap-x-1 sm:mt-6">
          {(plan.pricePrefix ?? "From") && (
            <span className="mr-1 text-sm font-medium text-white/55">
              {plan.pricePrefix ?? "From"}
            </span>
          )}
          <span className="text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl">
            <NumberFlow
              value={amount}
              format={{
                style: "currency",
                currency: isLocal ? "KES" : "USD",
                currencyDisplay: "narrowSymbol",
                maximumFractionDigits: 0,
              }}
              className="tabular-nums"
            />
          </span>
          <span className="text-sm font-semibold leading-6 tracking-wide text-white/55">
            / {plan.period}
          </span>
        </div>
        <p className="mt-2 text-xs text-white/50">{range}</p>
        <p className="mt-1 text-xs text-[#d0fe16]/80">{billingHint}</p>

        <ul
          role="list"
          className="mt-8 space-y-3 text-left text-sm leading-6 text-white/65"
        >
          {plan.features.map((feature) => (
            <li key={feature} className="flex gap-x-3">
              <Check
                className="h-6 w-5 flex-none text-[#d0fe16]"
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
              "w-full",
              isClosed
                ? "cursor-not-allowed border-white/10 bg-white/10 text-white/40 hover:bg-white/10 hover:text-white/40 shadow-none"
                : plan.isPopular
                  ? "bg-[#d0fe16] text-black hover:bg-[#d0fe16]/90"
                  : "border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white",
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
