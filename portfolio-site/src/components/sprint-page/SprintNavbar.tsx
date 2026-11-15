import { useIntake } from "@/context/IntakeContext";
import { openSprintModal } from "./SprintContactModal";

export function SprintNavbar() {
  const { parts, isClosed } = useIntake();
  const d = String(parts.days).padStart(2, "0");
  const h = String(parts.hours).padStart(2, "0");
  const m = String(parts.mins).padStart(2, "0");
  const s = String(parts.secs).padStart(2, "0");

  return (
    <div className="z-10 flex-none w-full h-auto sticky top-0" name="Navbar">
      <nav
        name="Navbar"
        className="place-content-center items-center gap-0 h-min flex relative overflow-visible backdrop-blur-[50px] bg-[rgba(0,0,0,0.01)] w-full opacity-100 p-0 [flex-flow:column]"
      >
        <div className="h-[46px] flex-none place-content-center items-center gap-2.5 w-full flex relative opacity-100 p-0 [overflow:var(--overflow-clip-fallback,clip)] [flex-flow:row] [background:linear-gradient(rgb(240,22,22)_0%,rgb(168,24,24)_100%)]">
          <div
            className="flex-col justify-start flex flex-none whitespace-pre w-auto h-auto relative transform-none opacity-100 [outline:none] [--extracted-r6o4lv:var(--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1,rgb(255,255,255))] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline]"
            data-framer-component-type="RichTextContainer"
          >
            <p
              dir="auto"
              className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] [--font-selector:RlM7TWFucm9wZS1leHRyYWJvbGQ=] [--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] [--framer-font-weight:800] [--framer-text-color:var(--extracted-r6o4lv,var(--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1,rgb(255,255,255)))] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] [&:not(:first-child)]:mt-[var(--framer-blockquote-paragraph-spacing,var(--framer-paragraph-spacing,0))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)]"
            >
              ⚠️ SPLIT PAYMENTS ARE ABOUT TO CLOSE
            </p>
          </div>
        </div>
        <div className="flex-none place-content-center items-center gap-4 w-full h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:column]">
          <div className="flex-none items-center w-full max-w-screen-xl h-min flex relative overflow-visible opacity-100 pt-3 sm:pt-4 pb-0 px-3 sm:px-8 [flex-flow:row] [place-content:center_space-between]">
            <div className="flex-1 items-center gap-2.5 w-auto h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:row] [place-content:center_flex-start]">
              <a href="/" className="flex items-center gap-2.5 no-underline group">
                <img
                  src="/portfolio-site/svg/i8.svg"
                  alt="Tedora Limited Logo"
                  className="w-8 h-8 sm:w-9 sm:h-9 object-contain group-hover:scale-105 transition-transform"
                />
                <div className="flex flex-col text-left">
                  <span className="text-white font-extrabold text-sm sm:text-base tracking-[0.05em] [font-family:'Mona_Sans',sans-serif]">
                    TEDORA LIMITED
                  </span>
                  <span className="text-white/60 font-medium text-[9px] sm:text-[10px] tracking-[0.08em] uppercase">
                    Tech • Research • Growth
                  </span>
                </div>
              </a>
            </div>
            <div className="hidden lg:flex flex-none place-content-center items-center gap-1.5 w-min h-min relative overflow-visible opacity-100 p-0 [flex-flow:row]">
              <div
                className="flex-col justify-start flex flex-none whitespace-pre w-auto h-auto relative transform-none opacity-100 [outline:none] [--extracted-r6o4lv:var(--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1,rgb(255,255,255))] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline] [--variable-reference-nzjw9qurk-y8rinz4oy:14]"
                data-framer-component-type="RichTextContainer"
              >
                <p
                  dir="auto"
                  className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] [--font-selector:RlM7TWFucm9wZS1zZW1pYm9sZA==] [--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] [--framer-font-size:calc(var(--variable-reference-NZjw9QURK-Y8rinZ4oY)*1px)] [--framer-font-weight:600] [--framer-text-color:var(--extracted-r6o4lv,var(--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1,rgb(255,255,255)))] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] [&:not(:first-child)]:mt-[var(--framer-blockquote-paragraph-spacing,var(--framer-paragraph-spacing,0))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)]"
                >
                  SPLIT PAYMENTS EXPIRING IN:
                </p>
              </div>
              <div className="flex-none w-auto h-auto relative opacity-100">
                <p className="text-[color:var(--token-6f710c13-c18b-4400-af70-e71b611badff,rgb(255,255,255))] font-medium text-sm leading-[1em] not-italic tracking-normal visible tabular-nums whitespace-nowrap m-0 p-0 [font-family:Manrope,'Manrope_Placeholder',sans-serif]">
                  {isClosed ? (
                    <span className="text-red-400 font-bold">INTAKE CLOSED</span>
                  ) : (
                    <>
                      {d}<span className="text-[color:var(--token-d0e434fb-7c19-4f57-aeb0-2fa9b157ddc1,rgb(204,204,204))]">Days</span>{" "}
                      {h}<span className="text-[color:var(--token-d0e434fb-7c19-4f57-aeb0-2fa9b157ddc1,rgb(204,204,204))]">Hours</span>{" "}
                      {m}<span className="text-[color:var(--token-d0e434fb-7c19-4f57-aeb0-2fa9b157ddc1,rgb(204,204,204))]">Minutes</span>{" "}
                      {s}<span className="text-[color:var(--token-d0e434fb-7c19-4f57-aeb0-2fa9b157ddc1,rgb(204,204,204))]">Seconds</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex-1 items-center gap-2.5 w-auto h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:row] [place-content:center_flex-end]">
              <div className="flex-none w-auto h-auto relative opacity-100">
                <a
                  className="framer-8cWff no-underline cursor-pointer place-content-center items-center gap-2 w-min h-min flex relative will-change-[unset] overflow-visible text-[#45c8f1] shadow-none opacity-100 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg border-0 [flex-flow:row] [--border-bottom-width:1px] [--border-color:var(--token-6e1dd630-cd02-44c9-b21a-a542833cf79b,rgb(10,9,13))] [--border-left-width:1px] [--border-right-width:1px] [--border-style:solid] [--border-top-width:1px] [background:linear-gradient(290deg,rgb(254,255,173)_0%,rgb(255,251,0)_30.2858%,rgb(254,255,173)_67.2878%,rgb(255,251,0)_100%)_rgba(0,0,0,0)]"
                  data-border="true"
                  data-reset="button"
                  href="#intake"
                  onClick={(e) => {
                    e.preventDefault();
                    openSprintModal();
                  }}
                  tabIndex={0}
                >
                  <div
                    className="flex-col justify-start flex flex-none whitespace-pre w-auto h-auto relative transform-none opacity-100 [outline:none] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline] [--variable-reference-l17oenc2g-slq7k4foq:var(--token-0aea2c7f-2a29-4473-80fd-0453c34792e4,rgb(112,110,122))] [--variable-reference-yk4k4bbgv-slq7k4foq:18] [--extracted-r6o4lv:var(--token-518f5c43-2a7d-48f3-9a8f-3d4fa14a1ea5,rgb(1,1,1))]"
                    data-framer-component-type="RichTextContainer"
                  >
                    <p className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] [--font-selector:RlM7TWFucm9wZS1ib2xk] [--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] [--framer-font-size:14px] [--framer-font-weight:700] [--framer-letter-spacing:0.02em] [--framer-line-height:1.4em] [--framer-text-color:var(--extracted-r6o4lv,var(--token-518f5c43-2a7d-48f3-9a8f-3d4fa14a1ea5,rgb(1,1,1)))] [--framer-text-transform:uppercase] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] [&:not(:first-child)]:mt-[var(--framer-blockquote-paragraph-spacing,var(--framer-paragraph-spacing,0))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)]">GET ACCESS NOW</p>
                  </div>
                </a>
              </div>
            </div>
          </div>
          <div className="flex-none w-full h-px relative overflow-hidden opacity-100 [background:radial-gradient(50%_50%at_50%_50%,var(--token-7049cce7-715e-45a0-a41e-932274474306,rgb(178,221,255))_0%,rgba(171,171,171,0)_100%)]" />
        </div>
      </nav>
    </div>
  );
}
