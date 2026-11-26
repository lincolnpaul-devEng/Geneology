import { PageLayout } from "./PageLayout";
import { PhilosophySection } from "./PhilosophySection";
import { CollaboratorsSection } from "./CollaboratorsSection";

export function PhilosophyPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "Why Choose Tedora Limited Over A Traditional Agency?",
        subtitle:
          "Direct principal engineering velocity without bloated agency hierarchies, junior handoffs, or endless scope creep.",
      }}
    >
      <PhilosophySection />
      <CollaboratorsSection />
    </PageLayout>
  );
}
