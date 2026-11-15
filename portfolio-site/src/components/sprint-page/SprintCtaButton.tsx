import React from "react";
import { Lock } from "lucide-react";
import { useIntake } from "@/context/IntakeContext";
import { openSprintModal } from "./SprintContactModal";

interface SprintCtaButtonProps {
  label?: string;
  className?: string;
}

export function SprintCtaButton({
  label = "APPLY TO SPRINT COHORT",
  className = "",
}: SprintCtaButtonProps) {
  const { isClosed } = useIntake();

  if (isClosed) {
    return (
      <div
        className={`w-full max-w-[400px] h-auto relative select-none cursor-not-allowed ${className}`}
        aria-disabled="true"
        title="Cohort intake has closed"
      >
        <div className="z-[2] flex-none place-content-center items-center gap-2.5 w-full h-min flex relative overflow-hidden bg-neutral-800/80 border border-neutral-700/80 shadow-none p-[1.4px] rounded-2xl">
          <div className="z-[4] flex-none place-content-center items-center gap-2 w-full h-min flex relative overflow-hidden px-6 py-3.5 rounded-[15.5px] bg-[#121117]/95 text-neutral-400">
            <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
            <span className="font-extrabold text-xs sm:text-sm tracking-wide text-neutral-300 uppercase [font-family:'Manrope',sans-serif]">
              INTAKE CLOSED • COHORT LOCKED
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`z-[1] flex-none w-full max-w-[400px] h-auto relative ${className}`}
      name="Popup Form"
    >
      <a
        name="Popup Form"
        href="#intake"
        onClick={(e) => {
          e.preventDefault();
          openSprintModal();
        }}
        qnipvfx8f="1000px"
        className="no-underline cursor-pointer place-content-center items-center gap-2.5 h-min flex relative overflow-visible text-[#45c8f1] max-w-full w-full opacity-100 p-0 rounded-2xl [flex-flow:column]"
        tabIndex={0}
      >
        <div className="will-change-[var(--framer-will-change-override,transform)] z-[2] flex-none place-content-center items-center gap-2.5 w-full h-min flex relative overflow-hidden bg-[rgb(59,59,59)] shadow-[rgba(255,255,255,0)_0px_1px_9px_0px] transform-none opacity-100 p-[1.4px] rounded-2xl [flex-flow:column] hover:shadow-[0_4px_30px_rgba(255,251,0,0.35)] transition-shadow">
          <div className="will-change-[var(--framer-will-change-override,transform)] z-[4] flex-none place-content-center items-center gap-2.5 w-full h-min flex relative overflow-hidden opacity-100 px-7 py-3 rounded-[15.5px] [flex-flow:column] [background:linear-gradient(290deg,rgb(254,255,173)_0%,rgb(255,251,0)_30.2858%,rgb(254,255,173)_67.2878%,rgb(255,251,0)_100%)]">
            <div className="will-change-[var(--framer-will-change-override,transform)] z-[1] flex-none w-[77px] h-[41px] absolute top-[calc(118.182%_-_20.5px)] left-[calc(8.82353%_-_38.5px)] overflow-hidden blur-[10px] opacity-[0.41] rounded-[999px] [background:radial-gradient(50%_50%,rgb(0,0,0)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />
            <div className="will-change-[var(--framer-will-change-override,transform)] z-[1] flex-none w-[92px] h-10 absolute top-[calc(2.22045e-14%_-_20px)] left-[calc(74.9035%_-_46px)] overflow-hidden blur-[10px] opacity-100 rounded-[999px] [background:radial-gradient(50%_50%,rgb(246,255,71)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />
            <div className="z-[2] flex-none place-content-center items-center gap-0 w-full h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:row]">
              <div
                className="flex-col justify-start flex flex-none select-none pointer-events-none whitespace-pre z-[1] w-auto h-auto relative transform-none opacity-100 [outline:none] [-webkit-user-select:none] [--extracted-r6o4lv:var(--token-f50a08ee-89ba-45ba-bd59-521f4e9cdc51,rgb(0,0,0))] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline]"
                data-framer-component-type="RichTextContainer"
              >
                <p className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[16px] sm:text-[18px] font-semibold tracking-[-0.02em] leading-[1.6em] text-black m-0 [font-family:'Inter_Display','Inter_Display_Placeholder',sans-serif]">
                  {label}
                </p>
              </div>
            </div>
          </div>
          <div className="z-[1] flex-none w-[95px] h-9 absolute top-[-19px] right-[-17px] overflow-hidden bg-[rgb(255,252,153)] blur-sm opacity-100 pointer-events-none" />
          <div className="z-[1] flex-none w-[54px] h-[46px] absolute bottom-[-18px] left-[-22px] overflow-hidden bg-[rgb(253,255,207)] blur-sm opacity-100 pointer-events-none" />
          <div className="z-[1] flex-none w-10 h-[34px] absolute bottom-[-17px] left-[-22px] overflow-hidden bg-[rgb(255,252,153)] blur-sm opacity-100 pointer-events-none" />
        </div>
      </a>
    </div>
  );
}
