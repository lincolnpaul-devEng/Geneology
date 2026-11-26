import { memo } from "react";

interface MarqueeTrack {
  ariaHidden?: boolean;
  items: string[];
}

const baseItems = [
  "High-Concurrency Architecture",
  "Enterprise SACCO & FinTech",
  "AI & WhatsApp Automation",
  "Kenya DPA & GDPR Compliant",
  "99.9% Uptime Architecture",
  "Zero Agency Bloat — Principal Engineering Leverage",
];

const logoMarqueeTracks: MarqueeTrack[] = [
  {
    items: [...baseItems, ...baseItems],
  },
  {
    ariaHidden: true,
    items: [...baseItems, ...baseItems],
  },
];

export const TickerSection = memo(function TickerSection() {
  return (
    <div className="framer-spotlight-ticker w-full select-none overflow-hidden bg-white border-y border-[#ececec] py-4 relative z-10">
      <div className="logo-marquee-track flex w-max">
        {logoMarqueeTracks.map((logoMarqueeTrack, index) => (
          <div
            key={index}
            className="flex items-center gap-12 sm:gap-20 pr-12 sm:pr-20 shrink-0"
            aria-hidden={logoMarqueeTrack.ariaHidden}
          >
            {logoMarqueeTrack.items.map((entry, itemIndex) => (
              <div
                key={itemIndex}
                className="inline-flex items-center gap-3 shrink-0 whitespace-nowrap text-[#141414] text-[13px] font-medium tracking-[-0.02em]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#5a7536]" aria-hidden="true" />
                <span>{entry}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});
