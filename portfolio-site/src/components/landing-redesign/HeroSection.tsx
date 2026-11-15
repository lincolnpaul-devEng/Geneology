import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HandwritingText } from "@/components/ui/handwriting-text";
import { Icon2, Icon3 } from "./icons";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function HeroSection() {
  const { isClosed } = useIntake();
  const [heroSide, setHeroSide] = useState<0 | 1>(1);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const duration = heroSide === 1 ? 12000 : 8000;
    const timer = setTimeout(() => {
      setHeroSide((prev) => (prev === 0 ? 1 : 0));
    }, duration);
    return () => clearTimeout(timer);
  }, [heroSide, isPaused]);
  return (
    <div className="framer-1ylpryk">
      <div className="framer-d4w4j7">
        <div className="framer-1sje6hj-container">
          <div className="framer-OMpPz framer-11e34pk" style={{ height: "100%", width: "100%", opacity: "0.45" }}>
            <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
              <img
                decoding="auto"
                width="2000"
                height="1124"
                sizes="100vw"
                src="/herobg.png" 
                alt="Picture of a multiple online attendees"
                style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
              />
            </div>
          </div>
        </div>
        <div className="framer-22ar7w" />
        <div className="framer-1dacr35" />
        <div className="framer-bow80c" />
      </div>
      <div className="framer-e2q4qm">
        <div className="framer-17mbzgc">
          <div className="framer-qo8woh">
            <div className="framer-1lkmrmg" style={{ height: "48px", width: "auto", display: "flex", alignItems: "center" }}>
              <a href="#" style={{ display: "inline-flex", alignItems: "center", gap: "12px", textDecoration: "none" }}>
                <img
                  src="/portfolio-site/svg/i8.svg"
                  alt="Tedora Limited Logo"
                  style={{ height: "42px", width: "42px", objectFit: "contain" }}
                />
                <div style={{ display: "flex", flexDirection: "column", textAlign: "left" }}>
                  <span style={{ color: "#ffffff", fontWeight: 800, fontSize: "17px", letterSpacing: "0.06em", fontFamily: "'Mona Sans', sans-serif" }}>
                    TEDORA LIMITED
                  </span>
                  <span style={{ color: "rgba(255,255,255,0.6)", fontWeight: 500, fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase" }}>
                    Tech • Research • Growth
                  </span>
                </div>
              </a>
            </div>
            <div className="framer-zetmcf-container">
              <div
                className="framer-QhW7G framer-1affpxg framer-v-4qz1ha"
                data-border="true"
                style={{ "--border-bottom-width": "1px", "--border-color": "rgba(250,250,250,0.1)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backdropFilter: "blur(20px)", backgroundColor: "rgba(0,0,0,0)", borderRadius: "24px", boxShadow: "inset 0px 0px 10px 0px var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", opacity: "1" } as React.CSSProperties}
              >
                <div className="framer-94xutj" style={{ opacity: "1" }}>
                  <div
                    className="framer-u1dt9v"
                    style={{ backgroundColor: "var(--token-31538414-9035-4880-bae7-d650ac13116b,rgb(225,29,72))", borderRadius: "100px", opacity: "1" }}
                  />
                  <div
                    className="framer-1c0ny3u"
                    style={{ backgroundColor: "var(--token-4c864c8a-a92f-4d54-be7f-3c663f3fbca7,rgb(249,112,102))", willChange: "transform", borderRadius: "100px", opacity: "0.3396", transform: "scale(1.453)" }}
                  />
                </div>
                <div
                  className="framer-1qmud8t"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-d057d591-fb7e-49e5-8b27-339bf21a2048,rgb(229,229,229))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", "--variable-reference-raa1U_djX-t2V1CWJAA": "12", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    dir="auto"
                    className="framer-text"
                    style={{ "--font-selector": "Q1VTVE9NO01vbmEgU2FucyBNZWRpdW0=", "--framer-font-family": "\"Mona Sans Medium\",\"Mona Sans Medium Placeholder\",sans-serif", "--framer-font-size": "calc(var(--variable-reference-raa1U_djX-t2V1CWJAA)*1px)", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-line-height": "1.6em", "--framer-text-alignment": "left", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-d057d591-fb7e-49e5-8b27-339bf21a2048,rgb(229,229,229)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(270deg,rgb(255,255,255) 0%,rgb(255,255,255) 0%,rgb(255,255,255) 39%,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 100%)" }}
                    >
                      AVAILABLE FOR HIGH-IMPACT CONTRACTS &amp; BUILDS: <strong className="framer-text">2026</strong>
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="framer-1r4cgo0-container">
            <div
              className="framer-mMoxC framer-k1rx"
              style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 45%)", height: "100%", width: "100%", opacity: "1" }}
            >
              <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                <img
                  decoding="auto"
                  width="1850"
                  height="1961"
                  src="/myprofile1.png"
                  alt="Lincoln — Principal Engineer at Tedora Limited"
                  style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", objectPosition: "center top", objectFit: "cover" }}
                />
              </div>
            </div>
          </div>
        </div>
        <div
          className="framer-1v8isdi"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="framer-c6wtzh">
            <AnimatePresence mode="wait">
              {heroSide === 0 ? (
                <motion.div
                  key="hero-side-0"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}
                >
                  <div className="framer-1ek10wr">
                    <div
                      className="framer-3fsm03"
                      data-framer-component-type="RichTextContainer"
                      style={{ transform: "none" }}
                    >
                      <h1
                        className="framer-text framer-styles-preset-1kqlpo2"
                        dir="auto"
                        style={{ "--framer-text-alignment": "center", "--framer-text-color": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))" } as React.CSSProperties}
                      >
                        We Engineer Digital Infrastructure &amp;{" "}
                        <span
                          className="framer-text"
                          style={{ "--framer-text-color": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))" } as React.CSSProperties}
                        >
                          High-Scale Software
                        </span>{" "}
                        That Drives{" "}
                        <span
                          className="framer-text"
                          style={{ "--framer-text-color": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))" } as React.CSSProperties}
                        >
                          Real Revenue
                        </span>
                      </h1>
                    </div>
                    <div
                      className="framer-1jdegd2"
                      data-framer-component-type="RichTextContainer"
                      style={{ transform: "none" }}
                    >
                      <p
                        className="framer-text framer-styles-preset-t11ifx"
                        dir="auto"
                        style={{ "--framer-text-alignment": "center", "--framer-text-color": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))" } as React.CSSProperties}
                      >
                        From custom software to enterprise systems, we engineer platforms built for performance, security, and long-term scalability.
                      </p>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="hero-side-1"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}
                >
                  <div
                    style={{
                      width: "100%",
                      maxWidth: "880px",
                      margin: "0 auto",
                      textAlign: "center",
                      padding: "8px 12px 16px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "16px",
                    }}
                  >
                    <div style={{ width: "100%", maxWidth: "800px" }}>
                      <HandwritingText
                        text="AI won't save a shitty product, the right people will..."
                        className="text-[#d0fe16] font-bold"
                        height="clamp(1.5rem, 3.8vw, 2.7rem)"
                        duration={2.0}
                        delay={0.15}
                        strokeWidth={1.8}
                      />
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                        alignItems: "center",
                        width: "100%",
                        maxWidth: "760px",
                      }}
                    >
                      <HandwritingText
                        text="Remember AI can code the entire website in days and in hours"
                        className="text-white/90"
                        height="clamp(1.05rem, 2.2vw, 1.45rem)"
                        duration={1.8}
                        delay={2.1}
                        strokeWidth={1.5}
                      />
                      <HandwritingText
                        text="but that is not a product but a prototype,"
                        className="text-white/70"
                        height="clamp(1.05rem, 2.2vw, 1.45rem)"
                        duration={1.4}
                        delay={3.8}
                        strokeWidth={1.5}
                      />
                      <HandwritingText
                        text="Thats where tedora comes it turns that ai bloated software"
                        className="text-[#d0fe16]"
                        height="clamp(1.1rem, 2.3vw, 1.5rem)"
                        duration={1.8}
                        delay={5.1}
                        strokeWidth={1.6}
                      />
                      <HandwritingText
                        text="to the final product that real users need"
                        className="text-white font-semibold"
                        height="clamp(1.2rem, 2.5vw, 1.65rem)"
                        duration={1.5}
                        delay={6.8}
                        strokeWidth={1.7}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="framer-1s8zl79">
              <div className="framer-1i5ifng-container">
                <div style={{ maxWidth: "100%", width: "100%", height: "auto", display: "flex", justifyContent: "center", alignItems: "center", position: "relative" }}>
                  {isClosed ? (
                    <div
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
              <div className="framer-w15usb-container">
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
            <div className="framer-qc9ltd">
              <div className="framer-1b003mf">
                <Icon2 className="framer-JtNFG framer-o7dvoh" role="presentation" />
                <div
                  className="framer-1h79ycq"
                  data-framer-component-type="RichTextContainer"
                  style={{ transform: "none" }}
                >
                  <p
                    className="framer-text framer-styles-preset-cwe8f5"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    <em className="framer-text">
                      <strong className="framer-text">Principal-Led Delivery &amp; Zero Bloat</strong>
                    </em>
                  </p>
                </div>
              </div>
              <div className="framer-q2e0da">
                <Icon3 className="framer-ddSE1 framer-1kqdrtu" role="presentation" />
                <div
                  className="framer-zgprbu"
                  data-framer-component-type="RichTextContainer"
                  style={{ transform: "none" }}
                >
                  <p
                    className="framer-text framer-styles-preset-cwe8f5"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    <em className="framer-text">
                      <strong className="framer-text">Production-Ready From Day 1</strong>
                    </em>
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
