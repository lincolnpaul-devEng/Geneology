import { TedoraLiquidGlassPromo } from '../tedora-liquid-glass-promo/TedoraLiquidGlassPromo';
interface MarqueeTrack {
  ariaHidden?: boolean;
  items: string[];
}

const baseItems = [
  "High-Concurrency Architecture",
  "Enterprise SACCO & FinTech",
  "AI & WhatsApp Automation",
  "Kenya DPA & GDPR Compliant",
  "KES50K+ Client Outcomes",
  "Zero Agency Bloat — Solo Dev Leverage",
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

export function SpotlightSection() {
  return (
    <div className="framer-1rpd7ns-container">
      <div
        className="framer-HQM1k framer-MkujO framer-dE8Rv framer-fWlru framer-MgGZV framer-1gja9en"
        style={{ width: "100%", opacity: "1" }}
      >
        <div className="framer-1dlpjic-container" style={{ opacity: "1" }}>
          <section style={{ width: "100%", height: "100%", overflow: "hidden", background: "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", display: "flex", alignItems: "center", padding: "14px 22px", boxSizing: "border-box" }}>
            <div
              className="logo-marquee-track"
              style={{ display: "flex", width: "max-content", flexShrink: "0", animationName: "logoMarqueeLeft", animationDuration: "28s", animationTimingFunction: "linear", animationIterationCount: "infinite", willChange: "transform" }}
            >
              {logoMarqueeTracks.map((logoMarqueeTrack, index) => (
                <div
                  key={index}
                  style={{ display: "flex", alignItems: "center", gap: "100px", paddingRight: "100px", flex: "0 0 auto" }}
                  aria-hidden={logoMarqueeTrack.ariaHidden}
                >
                  {logoMarqueeTrack.items.map((entry, index) => (
                    <div
                      key={index}
                      style={{ flex: "0 0 auto", whiteSpace: "nowrap", color: "var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(21,26,0))", opacity: "1", fontFamily: "\"Mona Sans\",\"Mona Sans Placeholder\",sans-serif", textTransform: "none", lineHeight: "1em", fontSize: "12px", fontStyle: "normal", fontWeight: "400", letterSpacing: "-0.03em" }}
                    >
                      {entry}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="framer-8mow13" style={{ opacity: "1" }}>
          <div
            className="framer-1nwpp16"
            data-border="true"
            style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backdropFilter: "blur(10px)", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
          >
            <div
              className="framer-m205o7"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.1)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", borderRadius: "12px", opacity: "1", overflow: "hidden" } as React.CSSProperties}
            >
              <TedoraLiquidGlassPromo />
            </div>
            <div className="framer-1p9gixs" style={{ opacity: "1" }}>
              <div className="framer-1q6rclt" style={{ width: "auto", aspectRatio: "4.8875/1", opacity: "1" }}>
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="1955"
                    height="400"
                    sizes="156.4px"
                    src="/dev.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-19y0vla" style={{ opacity: "1" }}>
                <div
                  className="framer-6zmo6d"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-1wi65aa": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <h4 className="framer-text framer-styles-preset-il251d" dir="auto">
                    We engineer{" "}
                    <span
                      className="framer-text"
                      style={{ "--framer-text-color": "var(--extracted-1wi65aa,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)))" } as React.CSSProperties}
                    >
                      production-ready software
                    </span>{" "}
                    built to ship and survive heavy user traffic
                  </h4>
                </div>
                <div
                  className="framer-1bzhav2"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-color": "var(--extracted-r6o4lv,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)))" } as React.CSSProperties}
                  >
                    <strong className="framer-text">Here&apos;s what that means for your company:</strong>
                  </p>
                </div>
                <div
                  className="framer-bo5zd1"
                  data-framer-component-type="RichTextContainer"
                  style={{ transform: "none", opacity: "1" }}
                >
                  <p className="framer-text framer-styles-preset-t11ifx" dir="auto">
                    Whether you are scaling a fast-moving startup, launching an enterprise system, or automating mission-critical workflows with AI...<br className="framer-text" /><br className="framer-text" />Tedora Limited doesn&apos;t just build prototypes that look good in presentations. We architect resilient, data-intensive backends, high-speed frontends, and automated pipelines designed to handle real loads and drive real revenue from day one.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
