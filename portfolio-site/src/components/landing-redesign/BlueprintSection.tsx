import React, { useRef, useState, useEffect, useCallback } from "react";
import { Icon10, Icon11, Icon12, Icon13, Icon14, Icon15, Icon16, Icon17, Icon18, Icon19, Icon20, Icon21, Icon4, Icon5, Icon6, Icon7, Icon8, Icon9 } from "./icons";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function BlueprintSection() {
  const { isClosed } = useIntake();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 12);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 12);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const handleScrollNext = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: 392, behavior: "smooth" });
  };

  const handleScrollPrev = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: -392, behavior: "smooth" });
  };

  return (
    <div className="framer-1s9nc7q-container">
      <div
        className="framer-G4z3P framer-YPeP3 framer-1fsd6mt"
        style={{ width: "100%", borderRadius: "0px", opacity: "1" }}
      >
        <div
          className="framer-drjfbu"
          data-framer-component-type="RichTextContainer"
          style={{ "--extracted-1qn201a": "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
        >
          <h2
            className="framer-text framer-styles-preset-j73nfc"
            dir="auto"
            style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
          >
            Your 5-Day AI Income{" "}
            <span
              className="framer-text"
              style={{ "--framer-text-color": "var(--extracted-1qn201a,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)))" } as React.CSSProperties}
            >
              <em className="framer-text">Blueprint</em>
            </span>
          </h2>
        </div>
        <div className="framer-jurwia" style={{ opacity: "1" }}>
          <div className="framer-1u4e3at-container" style={{ opacity: "1" }}>
            <div
              className="framer-iqyeh framer-17q76dc"
              style={{ width: "100%", height: "680px", position: "relative", overflow: "hidden", opacity: "1" }}
            >
              <div
                className="framer-l982y6"
                style={{
                  opacity: "1",
                  pointerEvents: "none",
                  zIndex: 10,
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0 14px",
                }}
              >
                <button
                  type="button"
                  aria-label="Previous episode"
                  onClick={handleScrollPrev}
                  className="framer-ztifl3"
                  tabIndex={canScrollLeft ? 0 : -1}
                  style={{
                    opacity: canScrollLeft ? "1" : "0",
                    pointerEvents: canScrollLeft ? "auto" : "none",
                    transition: "opacity 0.3s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s ease",
                    background: "none",
                    border: "none",
                    padding: 0,
                    outline: "none",
                    cursor: canScrollLeft ? "pointer" : "default",
                  }}
                >
                  <div
                    className="framer-1sqxz86"
                    data-border="true"
                    style={{
                      "--border-bottom-width": "1px",
                      "--border-color": "rgba(255,255,255,0.25)",
                      "--border-left-width": "1px",
                      "--border-right-width": "1px",
                      "--border-style": "solid",
                      "--border-top-width": "1px",
                      background: "linear-gradient(rgb(209,254,23) 44.1794%,rgb(242,255,189) 100%)",
                      borderRadius: "100px",
                      boxShadow: "0 0 16px rgba(209, 254, 23, 0.5)",
                      opacity: "1",
                      cursor: "pointer",
                      transition: "transform 0.15s ease, box-shadow 0.15s ease",
                    } as React.CSSProperties}
                  >
                    <Icon4
                      className="framer-eivmu framer-vjh5ku"
                      role="presentation"
                      style={{
                        "--1m6trwb": "0",
                        "--21h8s6": "rgb(0,0,0)",
                        "--pgex8v": "2.5",
                        transform: "translate(-50%,-50%) rotate(180deg)",
                        opacity: "1",
                      } as React.CSSProperties}
                    />
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Next episode"
                  onClick={handleScrollNext}
                  className="framer-gyc1s7"
                  tabIndex={canScrollRight ? 0 : -1}
                  style={{
                    opacity: canScrollRight ? "1" : "0",
                    pointerEvents: canScrollRight ? "auto" : "none",
                    transition: "opacity 0.3s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s ease",
                    background: "none",
                    border: "none",
                    padding: 0,
                    outline: "none",
                    cursor: canScrollRight ? "pointer" : "default",
                  }}
                >
                  <div
                    className="framer-1dlg7sc"
                    data-border="true"
                    style={{
                      "--border-bottom-width": "1px",
                      "--border-color": "rgba(255,255,255,0.25)",
                      "--border-left-width": "1px",
                      "--border-right-width": "1px",
                      "--border-style": "solid",
                      "--border-top-width": "1px",
                      background: "linear-gradient(rgb(209,254,23) 44.1794%,rgb(242,255,189) 100%)",
                      borderRadius: "100px",
                      boxShadow: "0 0 16px rgba(209, 254, 23, 0.5)",
                      opacity: "1",
                      cursor: "pointer",
                      transition: "transform 0.15s ease, box-shadow 0.15s ease",
                    } as React.CSSProperties}
                  >
                    <Icon4
                      className="framer-eivmu framer-6605qv"
                      role="presentation"
                      style={{
                        "--1m6trwb": "0",
                        "--21h8s6": "rgb(0,0,0)",
                        "--pgex8v": "2.5",
                        transform: "translate(-50%,-50%)",
                        opacity: "1",
                      } as React.CSSProperties}
                    />
                  </div>
                </button>
              </div>
              <div
                className="framer-1ye0ffv"
                draggable="false"
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: "90px",
                  zIndex: 4,
                  pointerEvents: "none",
                  background: "linear-gradient(90deg, rgb(0,0,0) 0%, rgba(0,0,0,0.8) 40%, rgba(0,0,0,0) 100%)",
                  opacity: canScrollLeft ? "1" : "0",
                  transition: "opacity 0.35s ease",
                }}
              />
              <div
                className="framer-1kfmfgj"
                draggable="false"
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  right: 0,
                  width: "120px",
                  zIndex: 4,
                  pointerEvents: "none",
                  background: "linear-gradient(270deg, rgb(0,0,0) 0%, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0) 100%)",
                  opacity: canScrollRight ? "1" : "0",
                  transition: "opacity 0.35s ease",
                }}
              />
              <div
                ref={scrollContainerRef}
                className="blueprint-scroll-track"
                style={{
                  width: "100%",
                  height: "100%",
                  overflowX: "auto",
                  overflowY: "hidden",
                  scrollbarWidth: "none",
                  msOverflowStyle: "none",
                  scrollBehavior: "smooth",
                  WebkitOverflowScrolling: "touch",
                  position: "relative",
                  zIndex: 2,
                }}
              >
                <div
                  className="framer-1utys0j"
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "row",
                    gap: "20px",
                    width: "max-content",
                    height: "100%",
                    padding: "0 20px",
                    opacity: "1",
                  }}
                >
                <div className="framer-1u06q5w-container" style={{ opacity: "1" }}>
                  <div
                    className="framer-jDNR0 framer-65t7va"
                    data-border="true"
                    style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(0,0,0,0.05)", height: "100%", width: "100%", borderRadius: "10px", opacity: "1" } as React.CSSProperties}
                  >
                    <div className="framer-9by5nw" style={{ opacity: "1" }}>
                      <div className="framer-18a7psf" style={{ opacity: "1" }}>
                        <div
                          className="framer-whnqmy"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW91bnN0YSBSZWd1bGFy", "--framer-font-family": "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", "--framer-font-size": "24px", "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Phase
                          </h3>
                        </div>
                        <div
                          className="framer-1km7l70"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(208,254,23)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7R0MgRVBJQ1BSTyBFeHRyYSBCb2xk", "--framer-font-family": "\"GC EPICPRO Extra Bold\",\"GC EPICPRO Extra Bold Placeholder\",sans-serif", "--framer-font-size": "180px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-line-height": "0.8em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(208,254,23))" } as React.CSSProperties}
                          >
                            <span
                              data-text-fill="true"
                              className="framer-text"
                              style={{ backgroundImage: "linear-gradient(0deg,rgb(250,255,232) 0%,rgb(208,254,23) 62.2912%)" }}
                            >
                              1
                            </span>
                          </h3>
                        </div>
                      </div>
                      <div className="framer-1enm4g8" style={{ opacity: "1" }}>
                        <div
                          className="framer-iowr7l"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "SW50ZXItQm9sZA==", "--framer-font-size": "24px", "--framer-font-weight": "700", "--framer-letter-spacing": "-0.04em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Architecture, Discovery &amp; Threat Modeling
                          </h3>
                        </div>
                        <div className="framer-1y5zkcc" style={{ opacity: "1" }}>
                          <Icon5 className="framer-YlwF8 framer-1uqqo78" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-ase50y"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              PHASE 01
                            </p>
                          </div>
                          <Icon6 className="framer-d4tNk framer-mkd26m" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-eks36d"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              SPRINT WEEK 1
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="framer-gqib0k" style={{ opacity: "1" }}>
                      <div
                        className="framer-1bbgf4b"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <div className="framer-143jm08" style={{ opacity: "1" }}>
                          <Icon7 className="framer-1ipic framer-1ofwvhj" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        </div>
                        <div
                          className="framer-nvmoxv"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Define system boundaries, domain model entities, and secure API contracts before writing code.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-syjizy"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon8 className="framer-1qsf5 framer-ijitcg" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-150nq4k"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Map threat surfaces, auth boundaries, and failure modes so the first sprint starts on solid ground.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-17zrvij"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon9 className="framer-LmhHe framer-oa4go9" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-xad3wk"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Prioritize the delivery roadmap around business-critical paths, not vanity features.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="framer-6i3cl0" style={{ transform: "rotate(-180deg)", opacity: "1" }}>
                      <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                        <img
                          decoding="auto"
                          loading="lazy"
                          width="2400"
                          height="1500"
                          src={"data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"512\" height=\"320\"><rect fill-opacity=\"0\"/></svg>"}
                          alt=""
                          style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover", backgroundBlendMode: "normal", backgroundClip: "content-box", backgroundPosition: "50% 50%", backgroundColor: "rgba(0,0,0,0)", backgroundImage: "var(--sf-img-22)", backgroundSize: "cover", backgroundOrigin: "content-box", backgroundRepeat: "no-repeat", backgroundAttachment: "scroll" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="framer-vdznxs-container" style={{ opacity: "1" }}>
                  <div
                    className="framer-jDNR0 framer-65t7va framer-v-edwda5"
                    data-border="true"
                    style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(0,0,0,0.05)", height: "100%", width: "100%", borderRadius: "10px", opacity: "1" } as React.CSSProperties}
                  >
                    <div className="framer-9by5nw" style={{ opacity: "1" }}>
                      <div className="framer-18a7psf" style={{ opacity: "1" }}>
                        <div
                          className="framer-whnqmy"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW91bnN0YSBSZWd1bGFy", "--framer-font-family": "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", "--framer-font-size": "24px", "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Phase
                          </h3>
                        </div>
                        <div
                          className="framer-1km7l70"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(208,254,23)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7R0MgRVBJQ1BSTyBFeHRyYSBCb2xk", "--framer-font-family": "\"GC EPICPRO Extra Bold\",\"GC EPICPRO Extra Bold Placeholder\",sans-serif", "--framer-font-size": "180px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-line-height": "0.8em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(208,254,23))" } as React.CSSProperties}
                          >
                            <span
                              data-text-fill="true"
                              className="framer-text"
                              style={{ backgroundImage: "linear-gradient(0deg,rgb(250,255,232) 0%,rgb(208,254,23) 62.2912%)" }}
                            >
                              2
                            </span>
                          </h3>
                        </div>
                      </div>
                      <div className="framer-1enm4g8" style={{ opacity: "1" }}>
                        <div
                          className="framer-iowr7l"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "SW50ZXItQm9sZA==", "--framer-font-size": "24px", "--framer-font-weight": "700", "--framer-letter-spacing": "-0.04em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Schema Design &amp; Data-Intensive Engineering
                          </h3>
                        </div>
                        <div className="framer-1y5zkcc" style={{ opacity: "1" }}>
                          <Icon5 className="framer-YlwF8 framer-1uqqo78" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-ase50y"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              PHASE 02
                            </p>
                          </div>
                          <Icon6 className="framer-d4tNk framer-mkd26m" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-eks36d"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              SPRINT WEEK 1
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="framer-gqib0k" style={{ opacity: "1" }}>
                      <div
                        className="framer-1bbgf4b"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <div className="framer-143jm08" style={{ opacity: "1" }}>
                          <Icon10 className="framer-6SUl5 framer-1ofwvhj" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        </div>
                        <div
                          className="framer-nvmoxv"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Model entities, indexes, and write/read paths for data that must stay consistent under load.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-syjizy"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon11 className="framer-cDUB7 framer-ijitcg" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-150nq4k"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Choose storage and caching strategies that match how the product actually grows.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-17zrvij"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon12 className="framer-R8H5f framer-oa4go9" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-xad3wk"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Document schemas and contracts so frontend, mobile, and backend stay aligned.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="framer-6i3cl0" style={{ transform: "rotate(-180deg)", opacity: "1" }}>
                      <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                        <img
                          decoding="auto"
                          loading="lazy"
                          width="2400"
                          height="1500"
                          src={"data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"512\" height=\"320\"><rect fill-opacity=\"0\"/></svg>"}
                          alt=""
                          style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover", backgroundBlendMode: "normal", backgroundClip: "content-box", backgroundPosition: "50% 50%", backgroundColor: "rgba(0,0,0,0)", backgroundImage: "var(--sf-img-22)", backgroundSize: "cover", backgroundOrigin: "content-box", backgroundRepeat: "no-repeat", backgroundAttachment: "scroll" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="framer-473009-container" style={{ opacity: "1" }}>
                  <div
                    className="framer-jDNR0 framer-65t7va framer-v-1rd8mey"
                    data-border="true"
                    style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(0,0,0,0.05)", height: "100%", width: "100%", borderRadius: "10px", opacity: "1" } as React.CSSProperties}
                  >
                    <div className="framer-9by5nw" style={{ opacity: "1" }}>
                      <div className="framer-18a7psf" style={{ opacity: "1" }}>
                        <div
                          className="framer-whnqmy"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW91bnN0YSBSZWd1bGFy", "--framer-font-family": "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", "--framer-font-size": "24px", "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Phase
                          </h3>
                        </div>
                        <div
                          className="framer-1km7l70"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(208,254,23)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7R0MgRVBJQ1BSTyBFeHRyYSBCb2xk", "--framer-font-family": "\"GC EPICPRO Extra Bold\",\"GC EPICPRO Extra Bold Placeholder\",sans-serif", "--framer-font-size": "180px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-line-height": "0.8em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(208,254,23))" } as React.CSSProperties}
                          >
                            <span
                              data-text-fill="true"
                              className="framer-text"
                              style={{ backgroundImage: "linear-gradient(0deg,rgb(250,255,232) 0%,rgb(208,254,23) 62.2912%)" }}
                            >
                              3
                            </span>
                          </h3>
                        </div>
                      </div>
                      <div className="framer-1enm4g8" style={{ opacity: "1" }}>
                        <div
                          className="framer-iowr7l"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "SW50ZXItQm9sZA==", "--framer-font-size": "24px", "--framer-font-weight": "700", "--framer-letter-spacing": "-0.04em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Core Engine &amp; Resilient API Development
                          </h3>
                        </div>
                        <div className="framer-1y5zkcc" style={{ opacity: "1" }}>
                          <Icon5 className="framer-YlwF8 framer-1uqqo78" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-ase50y"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              PHASE 03
                            </p>
                          </div>
                          <Icon6 className="framer-d4tNk framer-mkd26m" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-eks36d"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              SPRINT WEEK 1
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="framer-gqib0k" style={{ opacity: "1" }}>
                      <div
                        className="framer-1bbgf4b"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <div className="framer-143jm08" style={{ opacity: "1" }}>
                          <Icon13 className="framer-lZ1WP framer-1ofwvhj" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        </div>
                        <div
                          className="framer-nvmoxv"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Ship resilient APIs with clear contracts, retries, and idempotent writes where money or state matters.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-syjizy"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon14 className="framer-In32S framer-ijitcg" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-150nq4k"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Wire core domain services with observability from day one — logs, metrics, and traceable failures.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-17zrvij"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon15 className="framer-JBIXW framer-oa4go9" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-xad3wk"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Iterate in short cycles with production-ready increments, not throwaway prototypes.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="framer-6i3cl0" style={{ transform: "rotate(-180deg)", opacity: "1" }}>
                      <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                        <img
                          decoding="auto"
                          loading="lazy"
                          width="2400"
                          height="1500"
                          src={"data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"512\" height=\"320\"><rect fill-opacity=\"0\"/></svg>"}
                          alt=""
                          style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover", backgroundBlendMode: "normal", backgroundClip: "content-box", backgroundPosition: "50% 50%", backgroundColor: "rgba(0,0,0,0)", backgroundImage: "var(--sf-img-22)", backgroundSize: "cover", backgroundOrigin: "content-box", backgroundRepeat: "no-repeat", backgroundAttachment: "scroll" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="framer-1rkzrvo-container" style={{ opacity: "1" }}>
                  <div
                    className="framer-jDNR0 framer-65t7va framer-v-sd9dgj"
                    data-border="true"
                    style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(0,0,0,0.05)", height: "100%", width: "100%", borderRadius: "10px", opacity: "1" } as React.CSSProperties}
                  >
                    <div className="framer-9by5nw" style={{ opacity: "1" }}>
                      <div className="framer-18a7psf" style={{ opacity: "1" }}>
                        <div
                          className="framer-whnqmy"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW91bnN0YSBSZWd1bGFy", "--framer-font-family": "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", "--framer-font-size": "24px", "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Phase
                          </h3>
                        </div>
                        <div
                          className="framer-1km7l70"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(208,254,23)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7R0MgRVBJQ1BSTyBFeHRyYSBCb2xk", "--framer-font-family": "\"GC EPICPRO Extra Bold\",\"GC EPICPRO Extra Bold Placeholder\",sans-serif", "--framer-font-size": "180px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-line-height": "0.8em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(208,254,23))" } as React.CSSProperties}
                          >
                            <span
                              data-text-fill="true"
                              className="framer-text"
                              style={{ backgroundImage: "linear-gradient(0deg,rgb(250,255,232) 0%,rgb(208,254,23) 62.2912%)" }}
                            >
                              4
                            </span>
                          </h3>
                        </div>
                      </div>
                      <div className="framer-1enm4g8" style={{ opacity: "1" }}>
                        <div
                          className="framer-iowr7l"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "SW50ZXItQm9sZA==", "--framer-font-size": "24px", "--framer-font-weight": "700", "--framer-letter-spacing": "-0.04em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Security Hardening, Penetration Testing &amp; QA
                          </h3>
                        </div>
                        <div className="framer-1y5zkcc" style={{ opacity: "1" }}>
                          <Icon5 className="framer-YlwF8 framer-1uqqo78" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-ase50y"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              PHASE 04
                            </p>
                          </div>
                          <Icon6 className="framer-d4tNk framer-mkd26m" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-eks36d"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              SPRINT WEEK 1
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="framer-gqib0k" style={{ opacity: "1" }}>
                      <div
                        className="framer-1bbgf4b"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <div className="framer-143jm08" style={{ opacity: "1" }}>
                          <Icon16 className="framer-KrRbV framer-1ofwvhj" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        </div>
                        <div
                          className="framer-nvmoxv"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            See what to do with your first bit of extra income so it turns into long-term financial
                            security.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-syjizy"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon17 className="framer-Xk9Mt framer-ijitcg" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-150nq4k"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Run security reviews, auth checks, and regression QA before anything sensitive ships.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-17zrvij"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon18 className="framer-D8D7d framer-oa4go9" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-xad3wk"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Pressure-test edge cases, concurrency bugs, and permission gaps that demos never catch.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="framer-6i3cl0" style={{ transform: "rotate(-180deg)", opacity: "1" }}>
                      <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                        <img
                          decoding="auto"
                          loading="lazy"
                          width="2400"
                          height="1500"
                          src={"data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"512\" height=\"320\"><rect fill-opacity=\"0\"/></svg>"}
                          alt=""
                          style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover", backgroundBlendMode: "normal", backgroundClip: "content-box", backgroundPosition: "50% 50%", backgroundColor: "rgba(0,0,0,0)", backgroundImage: "var(--sf-img-22)", backgroundSize: "cover", backgroundOrigin: "content-box", backgroundRepeat: "no-repeat", backgroundAttachment: "scroll" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="framer-2ahama-container" style={{ opacity: "1" }}>
                  <div
                    className="framer-jDNR0 framer-65t7va framer-v-5px073"
                    data-border="true"
                    style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(0,0,0,0.05)", height: "100%", width: "100%", borderRadius: "10px", opacity: "1" } as React.CSSProperties}
                  >
                    <div className="framer-9by5nw" style={{ opacity: "1" }}>
                      <div className="framer-18a7psf" style={{ opacity: "1" }}>
                        <div
                          className="framer-whnqmy"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7TW91bnN0YSBSZWd1bGFy", "--framer-font-family": "\"Mounsta Regular\",\"Mounsta Regular Placeholder\",sans-serif", "--framer-font-size": "24px", "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Phase
                          </h3>
                        </div>
                        <div
                          className="framer-1km7l70"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(208,254,23)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "Q1VTVE9NVjI7R0MgRVBJQ1BSTyBFeHRyYSBCb2xk", "--framer-font-family": "\"GC EPICPRO Extra Bold\",\"GC EPICPRO Extra Bold Placeholder\",sans-serif", "--framer-font-size": "180px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-line-height": "0.8em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(208,254,23))" } as React.CSSProperties}
                          >
                            <span
                              data-text-fill="true"
                              className="framer-text"
                              style={{ backgroundImage: "linear-gradient(0deg,rgb(250,255,232) 0%,rgb(208,254,23) 62.2912%)" }}
                            >
                              5
                            </span>
                          </h3>
                        </div>
                      </div>
                      <div className="framer-1enm4g8" style={{ opacity: "1" }}>
                        <div
                          className="framer-iowr7l"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-a0htzi": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <h3
                            dir="auto"
                            className="framer-text"
                            style={{ "--font-selector": "SW50ZXItQm9sZA==", "--framer-font-size": "24px", "--framer-font-weight": "700", "--framer-letter-spacing": "-0.04em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-a0htzi,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Production Deployment, CI/CD &amp; Scale
                          </h3>
                        </div>
                        <div className="framer-1y5zkcc" style={{ opacity: "1" }}>
                          <Icon5 className="framer-YlwF8 framer-1uqqo78" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-ase50y"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              PHASE 05
                            </p>
                          </div>
                          <Icon6 className="framer-d4tNk framer-mkd26m" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(255,255,255)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                          <div
                            className="framer-eks36d"
                            data-framer-component-type="RichTextContainer"
                            style={{ "--extracted-r6o4lv": "rgb(255,255,255)", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", opacity: "0.65", transform: "none" } as React.CSSProperties}
                          >
                            <p
                              dir="auto"
                              className="framer-text"
                              style={{ "--font-selector": "SW50ZXItTWVkaXVt", "--framer-font-size": "14px", "--framer-font-weight": "500", "--framer-letter-spacing": "0px", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                            >
                              SPRINT WEEK 1
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="framer-gqib0k" style={{ opacity: "1" }}>
                      <div
                        className="framer-1bbgf4b"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <div className="framer-143jm08" style={{ opacity: "1" }}>
                          <Icon19 className="framer-XC12E framer-1ofwvhj" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        </div>
                        <div
                          className="framer-nvmoxv"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Stand up CI/CD, environments, and release gates so deploys stay boring and repeatable.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-syjizy"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon20 className="framer-TnA2K framer-ijitcg" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-150nq4k"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Tune for scale: caching, queues, and capacity so traffic spikes do not become outages.
                          </p>
                        </div>
                      </div>
                      <div
                        className="framer-17zrvij"
                        data-border="true"
                        style={{ "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.05)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: "8px", opacity: "1" } as React.CSSProperties}
                      >
                        <Icon21 className="framer-LMtA2 framer-oa4go9" role="presentation" style={{ "--1m6trwb": "0", "--21h8s6": "rgb(208,254,23)", "--pgex8v": "1.5", opacity: "1" } as React.CSSProperties} />
                        <div
                          className="framer-xad3wk"
                          data-framer-component-type="RichTextContainer"
                          style={{ "--extracted-r6o4lv": "rgb(255,255,255)", transform: "none", opacity: "1" } as React.CSSProperties}
                        >
                          <p
                            dir="auto"
                            className="framer-text"
                            style={{ "--framer-letter-spacing": "-0.04em", "--framer-text-color": "var(--extracted-r6o4lv,rgb(255,255,255))" } as React.CSSProperties}
                          >
                            Hand over runbooks, ownership, and next-iteration priorities so the system stays operable.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="framer-6i3cl0" style={{ transform: "rotate(-180deg)", opacity: "1" }}>
                      <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                        <img
                          decoding="auto"
                          loading="lazy"
                          width="2400"
                          height="1500"
                          src={"data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"512\" height=\"320\"><rect fill-opacity=\"0\"/></svg>"}
                          alt=""
                          style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover", backgroundBlendMode: "normal", backgroundClip: "content-box", backgroundPosition: "50% 50%", backgroundColor: "rgba(0,0,0,0)", backgroundImage: "var(--sf-img-22)", backgroundSize: "cover", backgroundOrigin: "content-box", backgroundRepeat: "no-repeat", backgroundAttachment: "scroll" }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
        <div
          className="framer-k1blca"
          style={{ backgroundColor: "rgba(208,254,22,0.5)", filter: "blur(144px)", opacity: "0.15" }}
        />
        <div
          className="framer-19mvu8y"
          style={{ backgroundColor: "rgba(208,254,22,0.5)", filter: "blur(107.25px)", opacity: "0.15" }}
        />
        <div className="framer-1is7otj" style={{ opacity: "1" }}>
          <div className="framer-1rqcym6-container" style={{ opacity: "1" }}>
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
                  SCHEDULE SPRINT CONSULTATION
                </a>
              )}
            </div>
          </div>
          <div className="framer-1yf4n0s-container" style={{ opacity: "1" }}>
            <div className="framer-SuV4w framer-1poz7a4" style={{ width: "100%", opacity: "1" }}>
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
  );
}
