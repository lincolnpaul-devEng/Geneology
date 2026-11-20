import { PageLayout } from "./PageLayout";
import { CapabilitiesSection } from "./CapabilitiesSection";
import { StackFeaturesSection } from "./StackFeaturesSection";
import { DetailsSection } from "./DetailsSection";

export function CapabilitiesPage() {
  return (
    <PageLayout>
      <CapabilitiesSection />
      <StackFeaturesSection />
      <DetailsSection />
    </PageLayout>
  );
}
