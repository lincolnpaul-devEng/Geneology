import { PageLayout } from "./PageLayout";
import { BlueprintSection } from "./BlueprintSection";

export function BlueprintPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "Your Production Delivery Blueprint",
        subtitle:
          "Five structured engineering phases taking systems from domain modeling and threat maps to resilient APIs, QA, and zero-drama scale.",
      }}
    >
      <BlueprintSection />
    </PageLayout>
  );
}
