import { PageLayout } from "./PageLayout";
import { PhilosophySection } from "./PhilosophySection";
import { CollaboratorsSection } from "./CollaboratorsSection";

export function PhilosophyPage() {
  return (
    <PageLayout>
      <PhilosophySection />
      <CollaboratorsSection />
    </PageLayout>
  );
}
