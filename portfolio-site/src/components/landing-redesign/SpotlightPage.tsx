import { PageLayout } from "./PageLayout";
import { SpotlightSection } from "./SpotlightSection";
import { ContributionsSection } from "./ContributionsSection";

export function SpotlightPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "Production Software Built to Survive Real Load",
        subtitle:
          "Resilient data-intensive backends, high-speed interfaces, and automated workflows — backed by live project activity from FounderOS.",
      }}
    >
      <SpotlightSection />
      <ContributionsSection />
    </PageLayout>
  );
}
