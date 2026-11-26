import { PageLayout } from "./PageLayout";
import { FoundersSection } from "./FoundersSection";
import { StoryTimelineSection } from "./StoryTimelineSection";

export function StoryPage() {
  return (
    <PageLayout
      pageHeader={{
        title: "The Co-Founders & Engineering Story Behind Tedora",
        subtitle:
          "Co-founded by Lincoln Paul and Benedict Mbuvi — combining principal software engineering, research consulting, and investor-focused product growth.",
      }}
    >
      <FoundersSection variant="story" />
      <StoryTimelineSection />
    </PageLayout>
  );
}
