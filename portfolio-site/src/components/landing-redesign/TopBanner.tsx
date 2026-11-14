import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { useIntake } from "@/context/IntakeContext";

export function TopBanner() {
  const { isClosed } = useIntake();

  // As soon as time is out, the banner disappears until the next intake is scheduled
  if (isClosed) {
    return null;
  }

  return (
    <div className="framer-l6kg62-container">
      <div
        className="framer-XwbwN framer-MgGZV framer-16929o4 framer-v-1pl8oyd"
        style={{ backgroundColor: "var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22))", width: "100%", opacity: "1" }}
      >
        <div className="framer-2s1nln" style={{ opacity: "1" }}>
          <div className="framer-16knd9u" style={{ opacity: "1" }}>
            <div className="framer-zhpknc" style={{ opacity: "1" }}>
              <div className="framer-14woge2" style={{ opacity: "1" }}>
                <div
                  className="framer-gbj34j"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-74be2a00-f316-4942-800c-cc697c2d3d7f,rgb(255,61,61))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    dir="auto"
                    className="framer-text"
                    style={{ "--font-selector": "Q1VTVE9NVjI7TW9uYSBTYW5zIEV4dHJhQm9sZA==", "--framer-font-family": "\"Mona Sans ExtraBold\",\"Mona Sans ExtraBold Placeholder\",sans-serif", "--framer-font-size": "10px", "--framer-font-weight": "800", "--framer-letter-spacing": "0.04em", "--framer-line-height": "1.25em", "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-74be2a00-f316-4942-800c-cc697c2d3d7f,rgb(255,61,61)))" } as React.CSSProperties}
                  >
                    <strong className="framer-text">🚨 ENGINEERING SPRINT INTAKE:</strong>
                  </p>
                </div>
              </div>
              <div className="framer-1edbskm-container" style={{ opacity: "1" }}>
                <p style={{ color: "var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0))", fontFamily: "\"Mona Sans\",\"Mona Sans Placeholder\",sans-serif", fontWeight: "800", fontSize: "12px", lineHeight: "1em", fontStyle: "normal", letterSpacing: "0em", margin: "0px", padding: "0px", visibility: "visible", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                  LIMITED <span style={{ color: "rgba(0,0,0,0.6)" }}>SLOTS</span> Q1{" "}
                  <span style={{ color: "rgba(0,0,0,0.6)" }}>/</span> Q2{" "}
                  <span style={{ color: "rgba(0,0,0,0.6)" }}>2026</span>
                </p>
              </div>
            </div>
          </div>
          <div className="framer-n5mgim" style={{ opacity: "1" }}>
            <div className="framer-15mxu6k" style={{ opacity: "1" }}>
              <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                <img
                  decoding="auto"
                  width="233"
                  height="212"
                  src="/portfolio-site/svg/i8.svg"
                  alt=""
                  style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "contain" }}
                />
              </div>
            </div>
            <div
              className="framer-q78d8m"
              data-framer-component-type="RichTextContainer"
              style={{ "--extracted-r6o4lv": "var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
            >
              <p
                className="framer-text framer-styles-preset-t11ifx"
                dir="auto"
                style={{ "--framer-text-alignment": "center", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)))" } as React.CSSProperties}
              >
                <strong className="framer-text">Engineering production-grade applications that ship fast and scale to millions of users...</strong>
              </p>
            </div>
          </div>
          <div className="framer-1yc50t4-container" style={{ opacity: "1" }}>
            <a href="#contact"
              onClick={(e) => { e.preventDefault(); openContactModal(); }}
              className="framer-hgavF framer-4gc2m9 framer-v-om1tzw"
              data-border="true"
              tabIndex={0}
              style={{ textDecoration: "none", cursor: "pointer", "--border-bottom-width": "1px", "--border-color": "rgba(255,255,255,0.3)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", backgroundColor: "var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0))", willChange: "transform", borderRadius: "100px", boxShadow: "none", opacity: "1", transform: "scale(1.0424)" } as React.CSSProperties}
            >
              <div
                data-framer-component-type="SVG"
                className="framer-1cn88ro"
                aria-hidden="true"
                style={{ imageRendering: "pixelated", flexShrink: "0", opacity: "1" }}
              >
                <div className="svgContainer" style={{ width: "100%", height: "100%", aspectRatio: "inherit" }}>
                  <TedoraLogo width="100%" height="100%" color="#d0fe16" />
                </div>
              </div>
              <div
                className="framer-1fskfnn"
                data-framer-component-type="RichTextContainer"
                style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", "--extracted-r6o4lv": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", transform: "none", opacity: "1" } as React.CSSProperties}
              >
                <p
                  dir="auto"
                  className="framer-text"
                  style={{ "--font-selector": "SW50ZXItRXh0cmFCb2xk", "--framer-font-size": "13px", "--framer-font-weight": "800", "--framer-letter-spacing": "-0.02em", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255)))" } as React.CSSProperties}
                >
                  BOOK STRATEGY CALL
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
