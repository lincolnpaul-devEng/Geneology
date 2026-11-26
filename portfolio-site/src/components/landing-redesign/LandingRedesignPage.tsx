import { PageLayout } from "./PageLayout";
import { FlooLandingScroll } from "@/components/ui/floo-landing-scroll";
import { TickerSection } from "./TickerSection";
import { FoundersSection } from "./FoundersSection";

export function LandingRedesignPage() {
  return (
    <PageLayout
      hideNavbar
      fullBleedTop={
        <div className="framer-floo-hero w-full">
          <FlooLandingScroll scrollMode="window" />
        </div>
      }
    >
      <TickerSection />
      <FoundersSection variant="home" />
    </PageLayout>
  );
}
