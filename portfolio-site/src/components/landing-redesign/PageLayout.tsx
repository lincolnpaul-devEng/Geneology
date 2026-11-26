import type { ReactNode } from "react";
import { EditorialPageHeader, type EditorialPageHeaderProps, Navbar } from "./Navbar";
import { FinalCtaSection } from "./FinalCtaSection";
import { FooterSection } from "./FooterSection";
import { ContactModal } from "@/components/ui/contact-modal";
import { WhatsAppFloatingButton } from "@/components/ui/WhatsAppFloatingButton";
import { IntakeProvider } from "@/context/IntakeContext";
import { useScrollExperience } from "./useScrollExperience";

interface PageLayoutProps {
  children: ReactNode;
  hideNavbar?: boolean;
  fullBleedTop?: ReactNode;
  pageHeader?: EditorialPageHeaderProps;
}

export function PageLayout({
  children,
  hideNavbar = false,
  fullBleedTop,
  pageHeader,
}: PageLayoutProps) {
  useScrollExperience();

  return (
    <IntakeProvider>
      <div className="landing-redesign-page min-h-screen w-full bg-[#fdfdfd] text-[#141414]">
        {pageHeader ? (
          <EditorialPageHeader {...pageHeader} />
        ) : (
          !hideNavbar && <Navbar />
        )}
        <main id="main" className="w-full">
          {fullBleedTop}
          {children}
          <FinalCtaSection />
          <FooterSection />
        </main>
        <ContactModal />
        <WhatsAppFloatingButton />
      </div>
    </IntakeProvider>
  );
}
