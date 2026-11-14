import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";
import { OpeningCountdown } from "./OpeningCountdown";
import { useIntake } from "@/context/IntakeContext";

export function CapabilitiesSection() {
  const { isClosed } = useIntake();
  return (
    <div className="framer-13k3f8r-container">
      <section
        className="framer-a3iHv framer-YPeP3 framer-MgGZV framer-fWlru framer-DfCkk framer-99fzff"
        tabIndex={0}
        style={{ maxWidth: "100%", width: "100%", opacity: "1" }}
      >
        <div className="framer-17cwef4" style={{ opacity: "1" }}>
          <div className="framer-1nzcm6a" style={{ opacity: "1" }}>
            <div className="framer-xceywt" style={{ opacity: "1" }}>
              <div className="framer-pji6rt" style={{ opacity: "1" }}>
                <div
                  className="framer-1ara0nx"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <h2
                    className="framer-text framer-styles-preset-j73nfc"
                    dir="auto"
                    style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
                  >
                    Core Capabilities &amp; Engineering Sprints
                  </h2>
                </div>
                <div
                  className="framer-1y4mavq"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-paragraph-spacing": "0px", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-t11ifx"
                    dir="auto"
                    style={{ "--framer-text-alignment": "center" } as React.CSSProperties}
                  >
                    Engineered to ship fast, eliminate tech debt, and scale to millions of users
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="framer-1m02cxy" style={{ opacity: "1" }}>
            <div
              className="framer-vpftvk"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-e0b9rc"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 56.4928%)", height: "auto", aspectRatio: "1.3917/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="4292"
                    height="3084"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                    src="/dataint.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-1q2f6sr" style={{ opacity: "1" }}>
                <div
                  className="framer-1x899am"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">Data-Intensive Architecture</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-1jhyrj1"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255)))" } as React.CSSProperties}
                  >
                    Design for concurrency, durable storage, and query patterns that keep products fast when traffic
                    and data volume climb — not just when demos look good.
                  </p>
                </div>
              </div>
            </div>
            <div
              className="framer-1sr879v"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-n71vn4"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 40.8889%)", height: "auto", aspectRatio: "1.39147/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="6000"
                    height="4312"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                    src="/webmobile.png"
                    alt="Revenue Chart"
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-we51t3" style={{ opacity: "1" }}>
                <div
                  className="framer-19xl2xc"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">Custom Web &amp; Mobile Platforms</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-bh1scf"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-e3621f5f-99ad-4a85-b0c9-f68b32cea718,rgb(255,255,255)))" } as React.CSSProperties}
                  >
                    How AI erased the <strong className="framer-text">3 biggest reasons people fail online</strong> (or
                    never start), and why a beginner today can out-earn someone with decades of experience.
                  </p>
                </div>
              </div>
            </div>
            <div
              className="framer-34ij2n"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-1ignkan"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 56.4928%)", height: "auto", aspectRatio: "1.39125/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="4292"
                    height="3085"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                     src="/whatsappauto.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-heddl0" style={{ opacity: "1" }}>
                <div
                  className="framer-12iabuw"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">AI &amp; WhatsApp Automation</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-129pevg"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    Why being an investor inside one of the fastest growing AI companies on record has me convinced the{" "}
                    <strong className="framer-text">next 12 months</strong> are the biggest opportunity window I&apos;ve
                    seen in 10 years online, and <strong className="framer-text">exactly</strong> what I&apos;d do about
                    it right now.
                  </p>
                </div>
              </div>
            </div>
            <div
              className="framer-3n3ckn"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-1fop7w"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 56.4928%)", height: "auto", aspectRatio: "1.39125/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="4292"
                    height="3085"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                     src="/fintech.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-1uf47zo" style={{ opacity: "1" }}>
                <div
                  className="framer-1mfvojr"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">FinTech &amp; SACCO Core Systems</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-1ybpcs5"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    Transactional cores for SACCOs and fintech: ledgers, auth, compliance-minded data handling, and
                    APIs built for real money movement — not prototype happy paths.
                  </p>
                </div>
              </div>
            </div>
            <div
              className="framer-kkw8pg"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-lcrvmb"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 56.4928%)", height: "auto", aspectRatio: "1.3919/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="4294"
                    height="3085"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                    src="/solodev.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-guqb3q" style={{ opacity: "1" }}>
                <div
                  className="framer-1vb8cxs"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">Principal-Led Delivery &amp; Speed</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-tnrxc9"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    One principal engineer from architecture through deploy — no agency handoffs, no junior relay,
                    and no weeks lost translating decisions across layers.
                  </p>
                </div>
              </div>
            </div>
            <div
              className="framer-1vzckpd"
              data-border="true"
              style={{ "--border-bottom-width": "1px", "--border-color": "rgb(34,34,34)", "--border-left-width": "1px", "--border-right-width": "1px", "--border-style": "solid", "--border-top-width": "1px", background: "linear-gradient(180deg,rgb(0,20,11) 0%,var(--token-a4487852-5aec-4622-a28e-ed763882daa6,rgb(0,0,0)) 100%)", borderRadius: "12px", opacity: "1" } as React.CSSProperties}
            >
              <div
                className="framer-1pgm3ny"
                style={{ mask: "linear-gradient(0deg,rgba(0,0,0,0) 0%,rgb(0,0,0) 56.4928%)", height: "auto", aspectRatio: "1.39125/1", opacity: "1" }}
              >
                <div style={{ position: "absolute", borderRadius: "inherit", cornerShape: "inherit", inset: "0px" }}>
                  <img
                    decoding="auto"
                    loading="lazy"
                    width="4292"
                    height="3085"
                    sizes="max((min(min(100vw, 1920px) - 144px, 1200px) - 40px) / 3, 50px)"
                    src="/productionsla.png"
                    alt=""
                    style={{ display: "block", width: "100%", height: "100%", borderRadius: "inherit", cornerShape: "inherit", objectPosition: "center center", objectFit: "cover" }}
                  />
                </div>
              </div>
              <div className="framer-1h4zjo9" style={{ opacity: "1" }}>
                <div
                  className="framer-1n07h42"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--extracted-r6o4lv": "var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90))", "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-pvnaxe"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start", "--framer-text-color": "var(--extracted-r6o4lv,var(--token-41402d7e-10ef-47ba-9616-98a814e4d4fe,rgb(0,213,90)))" } as React.CSSProperties}
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text"
                      style={{ backgroundImage: "linear-gradient(90deg,var(--token-7d604233-a281-4f90-9f4b-b7979ca1452f,rgb(208,254,22)) 0%,rgb(255,255,255) 88%)" }}
                    >
                      <strong className="framer-text">Production SLA &amp; Bug Audits</strong>
                    </span>
                  </p>
                </div>
                <div
                  className="framer-14nck3h"
                  data-framer-component-type="RichTextContainer"
                  style={{ "--framer-link-text-color": "rgb(0,153,255)", "--framer-link-text-decoration": "underline", transform: "none", opacity: "1" } as React.CSSProperties}
                >
                  <p
                    className="framer-text framer-styles-preset-7k29q8"
                    dir="auto"
                    style={{ "--framer-text-alignment": "start" } as React.CSSProperties}
                  >
                    Hardening, observability, and bug audits that protect uptime after launch — so production stays
                    calm when users, payments, and integrations get loud.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="framer-1l9l67a" style={{ opacity: "1" }} aria-hidden="true" />
        <div className="framer-4k6q5p" style={{ opacity: "1" }}>
          <div className="framer-fy4c3o-container" style={{ opacity: "1" }}>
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
                  START YOUR SPRINT
                </a>
              )}
            </div>
          </div>
          <div className="framer-1wfrri1-container" style={{ opacity: "1" }}>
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
      </section>
    </div>
  );
}
