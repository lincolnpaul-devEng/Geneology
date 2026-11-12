import {
  PricingSection as PricingUI,
  tedoraPricingPlans,
} from "@/components/ui/pricing"

export function PricingSection() {
  return (
    <div className="framer-pricing-section" style={{ width: "100%", maxWidth: "100%" }}>
      <PricingUI
        plans={tedoraPricingPlans}
        title="Transparent Service Pricing"
        description={
          "Nairobi-local and international rates for the work Tedora actually ships — web, SaaS, mobile, enterprise systems, and ongoing engineering retainers."
        }
      />
    </div>
  )
}
