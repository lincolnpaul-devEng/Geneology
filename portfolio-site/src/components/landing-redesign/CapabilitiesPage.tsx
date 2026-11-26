import { PageLayout } from "./PageLayout";
import { CapabilitiesSection } from "./CapabilitiesSection";
import { StackFeaturesSection } from "./StackFeaturesSection";
import { DetailsSection } from "./DetailsSection";

export function CapabilitiesPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "Core Capabilities & Engineering Services",
        subtitle:
          "Engineered to ship fast, eliminate tech debt, and scale to millions of users.",
      }}
    >
      <CapabilitiesSection />
      <StackFeaturesSection />
      <DetailsSection />
    </PageLayout>
  );
}
