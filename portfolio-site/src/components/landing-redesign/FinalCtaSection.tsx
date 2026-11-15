import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function FinalCtaSection() {
  const { isClosed } = useIntake();
  return (
    <div className="framer-4e7z7h-container">
      <section
        className="framer-wDdDt framer-dE8Rv framer-MgGZV framer-lkw4lw"
        style={{ maxWidth: "100%", width: "100%", opacity: "1" }}
      >
        <div
          className="framer-1tidhg0"
          data-border="true"
          style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
        >
          <div className="framer-1jijzps" style={{ opacity: "1" }}>
            <div className="framer-pnjrqy" style={{ opacity: "1" }}>
              <div
                className="framer-o59kvh"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 45%)", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="2162"
                    height="1372"
                    src="/myprofile1.png"
                    alt="Lincoln — Principal Engineer at Tedora Limited"
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "contain" }}
                  />
                </div>
              </div>
            </div>
            <div className="framer-5frkc3" style={{ opacity: "1" }}>
              <div className="framer-fkqkqo" style={{ opacity: "1" }}>
                <div
                  className="framer-1ljw1wr"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <h3
                    className="framer-text framer-styles-preset-1hsi4s5"
                    dir="auto"
                    style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
                  >
                    Request Project Intake
                  </h3>
                </div>
                <div
                  className="framer-1qrcvzf"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-t11ifx"
                    dir="auto"
                    style={{ "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255)))" } as React.CSSProperties}
                  >
                    Brief us on your roadmap — our principal engineers reply within 1 business day.
                  </p>
                </div>
              </div>
              <div className="framer-awh3i8" style={{ opacity: "1" }}>
                <div className="framer-fmt2hj-container" style={{ opacity: "1" }}>
                  <div style={{ maxWidth: "100%", width: "100%", height: "auto", display: "flex", justifyContent: "center", alignItems: "center", position: "relative" }}>
                    {isClosed ? (
                      <div
                        className="sprint-closed-btn"
                        style={{
                          position: "relative",
                          zIndex: "1",
                          background: "rgba(255, 255, 255, 0.08)",
                          color: "rgba(255, 255, 255, 0.4)",
                          border: "1px solid rgba(255, 255, 255, 0.12)",
                          borderRadius: "50px",
                          padding: "16px 24px",
                          cursor: "not-allowed",
                          width: "100%",
                          height: "auto",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "8px",
                          fontFamily: "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif",
                          fontSize: "18px",
                          fontStyle: "normal",
                          fontWeight: "400",
                          letterSpacing: "-0.01em",
                          lineHeight: "1em",
                          userSelect: "none",
                        }}
                      >
                        <TedoraLogo width={20} height={20} color="rgba(255,255,255,0.4)" />
                        REGISTRATIONS CLOSED
                      </div>
                    ) : (
                      <a href="#contact" onClick={(e) => { e.preventDefault(); openContactModal(); }} style={{ position: "relative", zIndex: "1", background: "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", color: "var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0))", borderWidth: "medium", borderStyle: "none", borderColor: "currentcolor", borderImage: "none", borderRadius: "50px", padding: "16px 24px", cursor: "pointer", width: "100%", height: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", boxShadow: "0 0 20px var(--token-7fcb1a62-851c-4637-b5e0-49b2568a180d,rgb(141,176,0))", fontFamily: "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", fontSize: "18px", fontStyle: "normal", fontWeight: "400", letterSpacing: "-0.01em", lineHeight: "1em", willChange: "transform", transform: "scale(1.02285)", textDecoration: "none" }}>
                        <TedoraLogo width={20} height={20} color="#000" />
                        REQUEST PROJECT INTAKE
                      </a>
                    )}
                  </div>
                </div>
                <div className="framer-18ookhe-container" style={{ opacity: "1" }}>
                  <div className="framer-SuV4w framer-1poz7a4" style={{ opacity: "1" }}>
                    {!isClosed && (
                      <div className="framer-psuphq" style={{ opacity: "1" }}>
                        <div
                          className="framer-xdt3hs"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW9uYSBTYW5zIFJlZ3VsYXI=", "--framer-font-family": "\"Mona Sans Regular\",\"Mona Sans Regular Placeholder\",sans-serif", "--framer-font-size": "10px", "--framer-letter-spacing": "0.04em", "--framer-line-height": "1.25em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255)))" } as React.CSSProperties}
                          >
                            <strong className="framer-text">CURRENT INTAKE CLOSES IN:</strong>
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="framer-10s4yax-container" style={{ opacity: "1" }}>
                      <OpeningCountdown />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div
            className="framer-1l43p43"
            style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 25%)", opacity: "1" }}
          >
            <div
              className="framer-17sj01t-container"
              style={{ willChange: "transform", opacity: "1", transform: "none" }}
            >
              <div className="framer-xJ6Q9 framer-bttj9z" style={{ height: "100%", width: "100%", opacity: "1" }}>
                <div
                  className="framer-1k2ll9b-container"
                  style={{ mask: "linear-gradient(51deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 100%)", opacity: "1" }}
                >
                  <div
                    data-framer-component-type="Shader"
                    style={{ display: "block", flex: "0 0 auto", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", overflow: "hidden", transform: "none" }}
                  >
                    <div style={{ position: "absolute", inset: "0px", width: "100%", height: "100%", opacity: "1" }}>
                      <canvas
                        draggable="false"
                        style={{ display: "block", width: "100%", height: "100%", backgroundBlendMode: "normal", background: "url('/landing-redesign/inline/31ecd1e43d6f.png')center center/100% 100%no-repeat scroll content-box content-box rgba(0,0,0,0)" }}
                        width="1200"
                        height="800"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
