import { PageLayout } from "./PageLayout";
import { PricingSection } from "./PricingSection";

export function PricingPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "Transparent Service Pricing",
        subtitle:
          "Nairobi-local and international rates for the work Tedora actually ships — web, SaaS, mobile, enterprise systems, and ongoing engineering retainers.",
      }}
    >
      <PricingSection />
    </PageLayout>
  );
}
