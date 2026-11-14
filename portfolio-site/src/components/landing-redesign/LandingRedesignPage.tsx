import { BlueprintSection } from "./BlueprintSection";
import { CapabilitiesSection } from "./CapabilitiesSection";
import { CollaboratorsSection } from "./CollaboratorsSection";
import { DetailsSection } from "./DetailsSection";
import { FinalCtaSection } from "./FinalCtaSection";
import { FooterSection } from "./FooterSection";
import { HeroSection } from "./HeroSection";
import { ContactModal } from "@/components/ui/contact-modal";
import { Icon23, Icon24, Icon25, Icon26, Icon27, Icon28, Icon29, Icon30, Icon31, Icon33, Icon34, Icon35, Icon36, Icon37, Icon38, Icon39, Icon40, Icon41, Icon42, Icon43, Icon44, Icon45 } from "./icons";
import { PhilosophySection } from "./PhilosophySection";
import { PricingSection } from "./PricingSection";
import { QuickRecapSection } from "./QuickRecapSection";
import { SpotlightSection } from "./SpotlightSection";
import { StackFeaturesSection } from "./StackFeaturesSection";
import { ContributionsSection } from "./ContributionsSection";
import { StoryTimelineSection } from "./StoryTimelineSection";
import { TopBanner } from "./TopBanner";
import { WhatsAppFloatingButton } from "@/components/ui/WhatsAppFloatingButton";
import { IntakeProvider } from "@/context/IntakeContext";
import { useScrollExperience } from "./useScrollExperience";
import "./landing-redesign.css";
import "./responsive.css";

export function LandingRedesignPage() {
  useScrollExperience();

  return (
    <IntakeProvider>
      <div className="landing-redesign-page">
        <TopBanner />
        <div id="main">
          <div
            className="framer-XiYrj framer-nldtb framer-MgGZV framer-9SN2d framer-h6hgl4"
            style={{ minHeight: "100vh", width: "100%", maxWidth: "100%" }}
          >
            <HeroSection />
            <div className="framer-nrdnlu-container" />
            <SpotlightSection />
            <BlueprintSection />
            <StackFeaturesSection />
            <DetailsSection />
            <CapabilitiesSection />
            <StoryTimelineSection />
            <ContributionsSection />
            <CollaboratorsSection />
            <PhilosophySection />
            <PricingSection />
            <div className="framer-16bh6g-container">
              <section className="framer-uPk0X framer-uhpspa" style={{ maxWidth: "100%", width: "100%", opacity: "1" }} />
            </div>
            <QuickRecapSection />
            <FinalCtaSection />
            <ContactModal />
            <FooterSection />
          </div>
        </div>
        <WhatsAppFloatingButton />
        <div
          style={{ position: "absolute", overflow: "hidden", bottom: "0", left: "0", width: "0", height: "0", zIndex: "0", contain: "strict" }}
          aria-hidden="true"
        >
          <Icon23 id="svg1691726079_1235" />{" "}
          <Icon24 role="presentation" id="695746930" />{" "}
          <Icon25 role="presentation" id="405654161" />{" "}
          <Icon26 role="presentation" id="3166100823" />{" "}
          <Icon27 role="presentation" id="2588847244" />{" "}
          <Icon28 role="presentation" id="1727193461" />{" "}
          <Icon29 role="presentation" id="1175745045" />{" "}
          <Icon30 role="presentation" id="535953797" />{" "}
          <Icon31 role="presentation" id="1529132500" />{" "}
          <img src="/landing-redesign/svg/i32.svg" alt="" id="1940697671" />{" "}
          <Icon33 role="presentation" id="78418125" />{" "}
          <Icon34 role="presentation" id="1179440402" />{" "}
          <Icon35 role="presentation" id="2922751717" />{" "}
          <Icon36 role="presentation" id="3899066744" />{" "}
          <Icon37 role="presentation" id="1537972964" />{" "}
          <Icon38 role="presentation" id="2799823982" />{" "}
          <Icon39 role="presentation" id="4135274068" />{" "}
          <Icon40 role="presentation" id="3593693949" />{" "}
          <Icon41 role="presentation" id="3813546745" />{" "}
          <Icon42 role="presentation" id="2206852335" />{" "}
          <Icon43 role="presentation" id="3329801533" />{" "}
          <Icon44 role="presentation" id="2155168161" />{" "}
          <Icon45 role="presentation" id="3312383153" />
        </div>
      </div>
    </IntakeProvider>
  );
}
