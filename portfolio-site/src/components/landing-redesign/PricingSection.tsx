import {
  PricingSection as PricingUI,
  tedoraOngoingPlans,
  tedoraPricingPlans,
} from "@/components/ui/pricing";

export function PricingSection() {
  return (
    <div className="framer-pricing-section w-full max-w-full">
      <PricingUI
        projectPlans={tedoraPricingPlans}
        ongoingPlans={tedoraOngoingPlans}
      />
    </div>
  );
}
