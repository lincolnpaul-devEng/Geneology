import { PageLayout } from "./PageLayout";
import { SpotlightSection } from "./SpotlightSection";
import { ContributionsSection } from "./ContributionsSection";

export function SpotlightPage() {
  return (
    <PageLayout>
      <SpotlightSection />
      <ContributionsSection />
    </PageLayout>
  );
}
