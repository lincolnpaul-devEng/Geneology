import { Icon20, Icon22, Icon6 } from "./icons";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function DetailsSection() {
  const { isClosed } = useIntake();
  return (
    <div className="framer-ne5eno-container">
      <div
        className="framer-WzVbz framer-YPeP3 framer-dE8Rv framer-MgGZV framer-uvlgq8"
        style={{ width: "100%", opacity: "1" }}
      >
        <div
          className="framer-y1jnat"
          data-border="true"
          style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(21,26,0)) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
        >
          <div className="framer-1az7grg" style={{ opacity: "1" }}>
            <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
              <img
                decoding="auto"
                width="1320"
                height="608"
                src=""
                alt=""
                style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
              />
            </div>
          </div>
          <div
            className="framer-149lbrq"
            data-framer-component-type="RichTextContainer"
            style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
          >
            <h2
              className="framer-text framer-styles-preset-j73nfc"
              dir="auto"
              style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
            >
              All The Details
            </h2>
          </div>
          <div className="framer-ff4f91" style={{ opacity: "1" }}>
            <div
              className="framer-s1kb3v"
              data-border="true"
              style={{ "--border-bottom-width": "0px", "--border-color": "var(--token-83ea81ff-0245-4581-9bea-392f3294c58a,rgb(28,30,32))", "--border-left-width": "0px", "--border-right-width": "0px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(45deg,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(0,38,20)) 0%,rgb(58,82,0) 100%)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
            >
              <div className="framer-1emnuap" style={{ opacity: "1" }}>
                <div
                  className="framer-127c6bc"
                  style={{ background: "linear-gradient(45deg,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(0,38,20)) 0%,var(--token-7fcb1a62-851c-4637-b5e0-49b2568a180d,rgb(0,168,86)) 100%)", borderRadius: "1000px", opacity: "1" }}
                >
                  <Icon20 className="framer-TnA2K framer-130efqn" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "var(--token-31db1b86-3c92-4afe-b326-b981b5000988,rgb(255,255,255))", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                </div>
                <div className="framer-xbjsyj" style={{ opacity: "1" }}>
                  <div
                    className="framer-16htmoc"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <h3
                      className="framer-text framer-styles-preset-1hsi4s5"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      WHAT
                    </h3>
                  </div>
                  <div
                    className="framer-1nf513n"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <p
                      className="framer-text framer-styles-preset-t11ifx"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      High-Impact Software Engineering &amp; Principal Technical Advisory for ambitious startups and enterprise organizations looking to build, scale, or modernize mission-critical systems.</p>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="framer-r8vwzo"
              data-border="true"
              style={{ "--border-bottom-width": "0px", "--border-color": "var(--token-83ea81ff-0245-4581-9bea-392f3294c58a,rgb(28,30,32))", "--border-left-width": "0px", "--border-right-width": "0px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(128deg,var(--token-7fcb1a62-851c-4637-b5e0-49b2568a180d,rgb(0,168,86)) 0%,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(0,38,20)) 100%)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
            >
              <div className="framer-pgc4pk" style={{ opacity: "1" }}>
                <div
                  className="framer-2hkkt7"
                  style={{ backgroundColor: "rgba(255,255,255,0.2)", borderRadius: "1000px", opacity: "1" }}
                >
                  <Icon6 className="framer-d4tNk framer-smm2e" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "var(--token-6f710c13-c18b-4400-af70-e71b611badff,rgb(255,255,255))", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                </div>
                <div className="framer-qyybfh" style={{ opacity: "1" }}>
                  <div
                    className="framer-8lvtui"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <h3
                      className="framer-text framer-styles-preset-1hsi4s5"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      WHEN
                    </h3>
                  </div>
                  <div
                    className="framer-1hl3v43"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <p
                      className="framer-text framer-styles-preset-t11ifx"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      Immediate Client Project Intake Open (Q4 2026 / Q1 2027). Projects run in agile 2-to-4 week delivery cycles with guaranteed milestones and clear deliverables.</p>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="framer-rwbqdy"
              data-border="true"
              style={{ "--border-bottom-width": "0px", "--border-color": "var(--token-83ea81ff-0245-4581-9bea-392f3294c58a,rgb(28,30,32))", "--border-left-width": "0px", "--border-right-width": "0px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(315deg,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(0,38,20)) 0%,rgb(58,82,0) 100%)", borderRadius: "20px", opacity: "1" } as React.CSSProperties}
            >
              <div className="framer-1fsbfj" style={{ opacity: "1" }}>
                <div
                  className="framer-3gwu9m"
                  style={{ background: "linear-gradient(315deg,var(--token-43913031-335a-4f87-8d69-23ffc3eeb97a,rgb(0,38,20)) 0%,var(--token-7fcb1a62-851c-4637-b5e0-49b2568a180d,rgb(0,168,86)) 100%)", borderRadius: "1000px", opacity: "1" }}
                >
                  <Icon22 className="framer-ewdLd framer-c6i6sb" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "var(--token-31db1b86-3c92-4afe-b326-b981b5000988,rgb(255,255,255))", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                </div>
                <div className="framer-lv7xb5" style={{ opacity: "1" }}>
                  <div
                    className="framer-1blx1iy"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <h3
                      className="framer-text framer-styles-preset-1hsi4s5"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      WHERE
                    </h3>
                  </div>
                  <div
                    className="framer-pp305g"
                    data-framer-component-type="RichTextContainer"
                    style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                  >
                    <p
                      className="framer-text framer-styles-preset-t11ifx"
                      dir="auto"
                      style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                    >
                      Delivered Globally &amp; In-Person across Nairobi, Kenya. Full asynchronous communication via Slack/WhatsApp with weekly architecture reviews.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="framer-1q0qlup-container" style={{ opacity: "0.5" }}>
            <div
              style={{ height: "100%", width: "100%", borderRadius: "0px", opacity: "1" }}
            >
              <canvas
                width="1200"
                style={{ width: "100%", height: "100%", borderRadius: "inherit", backgroundBlendMode: "normal", background: "url('/landing-redesign/inline/dc797cb156fe.png')center center/100% 100%no-repeat scroll content-box content-box rgba(0,0,0,0)" }}
                height="60"
              />
            </div>
          </div>
          <div className="framer-1k94jwp-container" style={{ opacity: "0.5" }}>
            <div
              style={{ height: "100%", width: "100%", borderRadius: "0px", opacity: "1" }}
            >
              <canvas
                width="1200"
                style={{ width: "100%", height: "100%", borderRadius: "inherit", backgroundBlendMode: "normal", background: "url('/landing-redesign/inline/b97a4f67401f.png')center center/100% 100%no-repeat scroll content-box content-box rgba(0,0,0,0)" }}
                height="60"
              />
            </div>
          </div>
          <div className="framer-1iph7n4" style={{ opacity: "1" }}>
            <div className="framer-1llm66x-container" style={{ opacity: "1" }}>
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
            <div className="framer-bszmoy-container" style={{ opacity: "1" }}>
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
    </div>
  );
}
