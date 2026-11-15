import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function PhilosophySection() {
  const { isClosed } = useIntake();
  return (
    <div className="framer-1204awz-container">
      <section
        className="framer-34lyI framer-YPeP3 framer-jfmuP framer-MgGZV framer-1h5cubi framer-v-1th6hnd"
        style={{ maxWidth: "100%", width: "100%", opacity: "1" }}
      >
        <div className="framer-7wycso" style={{ opacity: "1" }}>
          <div
            className="framer-600ggp"
            data-border="true"
            style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,var(--token-d5ef1e67-1efa-46dc-8352-a52a25182fd8,rgba(208,254,22,0.25)) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 80%)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
          >
            <div className="framer-11bufwm" style={{ opacity: "1" }}>
              <div
                className="framer-hchnmm"
                data-framer-component-type="RichTextContainer"
                style={{ transform: "none", opacity: "1" }}
              >
                <h2
                  className="framer-text framer-styles-preset-j73nfc"
                  dir="auto"
                  style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
                >
                  &quot;Why Choose Tedora Limited Over A Traditional Agency?&quot;
                </h2>
              </div>
            </div>
            <div className="framer-ktrog9" style={{ opacity: "1" }}>
              <div
                className="framer-r4zs3"
                style={{ height: "auto", aspectRatio: "1.24259/1", borderRadius: "20px", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="2684"
                    height="2160"
                    src="/dev2.png"
                    alt="Man working on laptop in dimly lit office"
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div
                className="framer-126npub"
                data-border="true"
                style={{ "--border-bottom-width": "1px", "--border-color": "rgba(244,255,98,0.18)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.03)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
              >
                <div
                  className="framer-5c93pd"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-1iakedh": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", "--extracted-1w3ko1f": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", "--extracted-3sq8v0": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", "--extracted-7uwinj": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-dy2frg"
                    dir="auto"
                    style={{ "--framer-text-alignment": "left" } as React.CSSProperties}
                  >
                    At{" "}
                    <span
                      className="framer-text"
                      style={{ "--framer-text-color": "var(--extracted-1w3ko1f,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)))" } as React.CSSProperties}
                    >
                      <strong className="framer-text">Tedora Limited</strong>
                    </span>
                    , we eliminate bloated agency hierarchies, junior-developer handoffs, and endless scope creep. You get direct access to a{" "}
                    <span
                      className="framer-text"
                      style={{ "--framer-text-color": "var(--extracted-3sq8v0,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)))" } as React.CSSProperties}
                    >
                      <strong className="framer-text">principal software engineer</strong>
                    </span>
                    {" "}who delivers high-performance web applications with solo-team velocity and enterprise-grade reliability.
                  </p>
                  <p
                    className="framer-text framer-styles-preset-dy2frg"
                    dir="auto"
                    style={{ "--framer-text-alignment": "left" } as React.CSSProperties}
                  >
                    Tedora Limited operates with solo developer velocity backed by principal-level computer science expertise. When you work with us, the engineer who designs the architecture is the engineer who writes and deploys the code.
                  </p>
                </div>
              </div>
            </div>
            <div className="framer-z66ggq" style={{ opacity: "1" }}>
              <div className="framer-155cyj4-container" style={{ opacity: "1" }}>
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
                      SCHEDULE PROJECT STRATEGY
                    </a>
                  )}
                </div>
              </div>
              <div className="framer-m8fbrk-container" style={{ opacity: "1" }}>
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
                          <strong className="framer-text">NEXT OPENING IN:</strong>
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
      </section>
    </div>
  );
}
