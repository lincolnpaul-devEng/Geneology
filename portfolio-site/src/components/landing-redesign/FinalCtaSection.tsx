import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";
import { EDITORIAL_SKY_IMAGE } from "./Navbar";

export function FinalCtaSection() {
  const { isClosed } = useIntake();

  return (
    <section className="w-full px-4 sm:px-8 py-14 sm:py-20 bg-[#fdfdfd]">
      <div
        className="relative max-w-[1200px] mx-auto rounded-[28px] sm:rounded-[34px] border border-[#e6e8e2] bg-[#fafafa] overflow-hidden shadow-[0_20px_50px_-34px_rgba(20,30,40,0.2)]"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(167,203,224,0.16) 0%, rgba(250,250,250,0.96) 52%, rgba(236,243,226,0.55) 100%), url('${EDITORIAL_SKY_IMAGE}')`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="relative z-10 px-6 sm:px-12 py-12 sm:py-16 flex flex-col items-center text-center">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-white shadow-[0_8px_24px_rgba(15,25,35,0.12)] bg-[#0b0b0f] mb-6">
            <img
              decoding="auto"
              loading="lazy"
              width="2162"
              height="1372"
              src="/myprofile1.png"
              alt="Lincoln — Principal Engineer at Tedora Limited"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <h2 className="font-serif-editorial text-[34px] sm:text-[46px] leading-[1.06] font-[450] text-[#111111] max-w-[640px]">
            Request Project Intake
          </h2>

          <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#3c3c3c] max-w-[540px]">
            Brief us on your roadmap — our principal engineers reply within 1 business day.
          </p>

          <div className="mt-8 flex flex-col items-center gap-4 w-full max-w-[340px]">
            {isClosed ? (
              <div className="w-full h-[54px] px-7 rounded-[10px] bg-[#1e1e1e]/75 text-white/65 border border-black/10 inline-flex items-center justify-center gap-2.5 text-[14px] font-medium cursor-not-allowed select-none">
                <TedoraLogo width={18} height={18} color="rgba(255,255,255,0.55)" />
                <span>REGISTRATIONS CLOSED</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openContactModal()}
                className="w-full h-[54px] px-7 rounded-[10px] bg-[#1e1e1e] hover:bg-[#111111] text-white inline-flex items-center justify-center gap-2.5 text-[14px] font-medium cursor-pointer shadow-[0_10px_28px_rgba(0,0,0,0.16)] transition-all hover:-translate-y-0.5"
              >
                <TedoraLogo width={18} height={18} color="#d0fe16" />
                <span>REQUEST PROJECT INTAKE</span>
              </button>
            )}

            <div className="flex flex-col items-center gap-1">
              {!isClosed && (
                <span className="font-mono-editorial text-[10px] font-semibold tracking-[0.06em] uppercase text-[#5a7536]">
                  CURRENT INTAKE CLOSES IN:
                </span>
              )}
              <OpeningCountdown />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
