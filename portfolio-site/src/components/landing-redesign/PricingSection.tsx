import {
  PricingSection as PricingUI,
  tedoraPricingPlans,
} from "@/components/ui/pricing";

export function PricingSection() {
  return (
    <div className="framer-pricing-section w-full max-w-full">
      <PricingUI
        plans={tedoraPricingPlans}
        title="Engagement Tiers & Starting Rates"
        description="Switch between Nairobi / East Africa (KES) and International (USD) engagements. Final scope is confirmed after a brief technical consult."
      />
    </div>
  );
}
