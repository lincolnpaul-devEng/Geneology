import { Icon13, Icon14, Icon15, Icon16, Icon17 } from "./icons";
import { SprintBookCall } from "./SprintBookCall";
import { SprintContactModal } from "./SprintContactModal";
import { SprintDeadline } from "./SprintDeadline";
import { SprintFaq } from "./SprintFaq";
import { SprintFinalCta } from "./SprintFinalCta";
import { SprintFooter } from "./SprintFooter";
import { SprintGuarantee } from "./SprintGuarantee";
import { SprintHero } from "./SprintHero";
import { SprintNavbar } from "./SprintNavbar";
import { SprintOfferings } from "./SprintOfferings";
import { SprintPricing } from "./SprintPricing";
import "./sprint-page.css";

export function SprintPage() {
  return (
    <div className="sprint-page-page leading-[normal] box-border text-[100%] text-[#3c4858] m-0 p-0 [font-family:sans-serif] [--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1:#fff] [--token-64f5bd03-6b7a-43e3-ba7b-3a0b2b8b7a5e:#f2f9fe] [--token-d2bc7a45-11e0-468d-8e86-da93ff072b7c:#afafaf] [--token-0c2a37bd-a518-4be7-ad0d-0de6e24f8c72:#00041f] [--token-1deb2522-bfc2-49f8-8342-04779dd01b16:#996102] [--token-0aea2c7f-2a29-4473-80fd-0453c34792e4:#706e7a] [--token-6e1dd630-cd02-44c9-b21a-a542833cf79b:#0a090d] [--token-518f5c43-2a7d-48f3-9a8f-3d4fa14a1ea5:#010101] [--token-a929069a-7ea7-40ad-b0e3-511b9ef2472b:#1570ef] [--token-90cc85bd-6083-4ac2-af67-f188d4052fe6:#175cd3] [--token-478605a9-7d53-48cf-b49e-fa520e13d8b5:#102a56] [--token-dac0bec6-6acb-444c-ac02-87950f2b7f18:#181921] [--token-b5d64e1c-d37d-4055-8848-8c028ccb4878:#161824] [--token-39139dc2-5826-48d3-90f9-4b466d460b8b:#4baefa] [--token-addc974a-c243-4fe2-b620-bb6ebbe181d7:#00aeff] [--token-f952b3ab-38a5-4ac1-93a7-22349b7f3cc8:#fff600] [--token-11aa5cf4-defd-454c-93a8-b9ea52d60973:#000] [--token-87452f0b-8373-447b-b65c-8fb9f2d8db72:#ffa201] [--token-3d978e95-75b3-408a-8748-8f8e18fa7954:#664001] [--token-6f710c13-c18b-4400-af70-e71b611badff:#fff] [--token-78b34fd2-8b43-469d-907a-de057a0890a7:#00d42a] [--token-67527bae-cc15-4839-8636-c9b28351e4d7:#fff] [--token-f50a08ee-89ba-45ba-bd59-521f4e9cdc51:#000] [--token-e4e6cca0-19fa-483d-9220-ccc9f275a14b:#ffb433] [--token-31db1b86-3c92-4afe-b326-b981b5000988:#fff] [--token-02cf66b2-a689-45da-a0bb-c92df1d7b909:#17191b] [--framer-will-change-override:none] [--framer-will-change-filter-override:none] [background:var(--token-518f5c43-2a7d-48f3-9a8f-3d4fa14a1ea5,rgb(1,1,1))] supports-[background:-webkit-named-image(i))_and_(not_(grid-template-rows:subgrid)]:[--framer-will-change-override:transform] supports-[background:-webkit-named-image(i))_and_(not_(position-area:top_right)]:[--framer-will-change-filter-override:filter] supports-[aspect-ratio:1]:[--framer-aspect-ratio-supported:auto] min-h-screen flow-root">
      <div className="box-border m-0 p-0">
        <div className="framer-sHnqf framer-XL5gH framer-NqQBD framer-MXete framer-d5sYX bg-[color:var(--token-518f5c43-2a7d-48f3-9a8f-3d4fa14a1ea5,#010101)] h-min items-center gap-0 flex relative min-h-screen w-auto p-0 [overflow:var(--overflow-clip-fallback,clip)] [flex-flow:column] [place-content:center_flex-start]">
          <div className="h-min flex-none place-content-center items-center gap-0 w-full flex relative p-0 [overflow:var(--overflow-clip-fallback,clip)] [flex-flow:column]">
            <SprintNavbar />
            <SprintHero />
            <SprintOfferings />
            <SprintPricing />
            <SprintGuarantee />
            <SprintDeadline />
            <SprintBookCall />
            <SprintFaq />
            <SprintFinalCta />
            <SprintFooter />
          </div>
          <SprintContactModal />
          <div className="z-50 fixed bottom-6 right-6 flex items-center justify-center">
            <a
              className="inline-flex items-center justify-center cursor-pointer no-underline transition-transform duration-150 hover:scale-105"
              href="https://api.whatsapp.com/send?phone=254706353253&text=Hey%2C%20I%20have%20some%20questions%20about%20the%20Sprint"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ask questions on WhatsApp"
            >
              <img
                src="/whatsapplogo.png"
                alt="WhatsApp"
                width={52}
                height={52}
                className="w-[52px] h-[52px] block object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] hover:drop-shadow-[0_6px_20px_rgba(37,211,102,0.45)] transition-all"
              />
            </a>
          </div>
          <div className="flex-none w-auto h-auto relative" />
        </div>
      </div>
      <div aria-hidden="true" className="absolute overflow-hidden w-0 h-0 z-0 left-0 bottom-0 [contain:strict]">
        <Icon13 className="inline align-baseline [outline:none]" id="svg11473287454" />{" "}
        <Icon14 className="inline align-baseline [outline:none]" id="svg9343570413" />{" "}
        <Icon15 className="inline align-baseline [outline:none]" role="presentation" id="4187096992" />{" "}
        <Icon16 className="inline align-baseline [outline:none]" role="presentation" id="450316432" />{" "}
        <Icon17 className="inline align-baseline [outline:none]" role="presentation" id="1724523750" />
      </div>
    </div>
  );
}
