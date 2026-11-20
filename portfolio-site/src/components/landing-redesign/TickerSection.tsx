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
    <div
      className="framer-spotlight-ticker select-none"
      style={{
        width: "100vw",
        position: "relative",
        left: "50%",
        transform: "translateX(-50%)",
        overflow: "hidden",
        backgroundColor: "#ffffff",
        margin: "0",
        padding: "0",
        zIndex: 10,
      }}
    >
      <section
        style={{
          width: "100%",
          overflow: "hidden",
          background: "#ffffff",
          display: "flex",
          alignItems: "center",
          padding: "14px 0",
          boxSizing: "border-box",
        }}
      >
        <div
          className="logo-marquee-track"
          style={{
            display: "flex",
            width: "max-content",
            flexShrink: "0",
            animationName: "logoMarqueeLeft",
            animationDuration: "28s",
            animationTimingFunction: "linear",
            animationIterationCount: "infinite",
            willChange: "transform",
          }}
        >
          {logoMarqueeTracks.map((logoMarqueeTrack, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "100px",
                paddingRight: "100px",
                flex: "0 0 auto",
              }}
              aria-hidden={logoMarqueeTrack.ariaHidden}
            >
              {logoMarqueeTrack.items.map((entry, itemIndex) => (
                <div
                  key={itemIndex}
                  style={{
                    flex: "0 0 auto",
                    whiteSpace: "nowrap",
                    color: "#151a00",
                    fontFamily: '"Mona Sans", sans-serif',
                    textTransform: "none",
                    lineHeight: "1.2em",
                    fontSize: "13px",
                    fontStyle: "normal",
                    fontWeight: "500",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {entry}
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
});
