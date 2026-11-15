import { useState } from "react";
import { Icon12 } from "./icons";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How does the free sprint onboarding track work?",
    answer:
      "Anyone can join our general sprint onboarding track completely free. Once you register, you receive immediate access to the introductory curriculum, production templates, core tooling setup guides, and our community channels. This lets you build foundational skills and validate your work before taking on client deliverables.",
  },
  {
    question: "What happens once I submit my intake application?",
    answer:
      "Your application is reviewed by our engineering and intake system within 24 hours. Based on your skill level and chosen track (Software & AI, Sales, Content, or Operations), you are routed into a specialized WhatsApp working group with dedicated track leads and real-time sprint milestones.",
  },
  {
    question: "How does the 'Train-to-Hire' talent incubation model work?",
    answer:
      "We use the free sprint and hands-on build challenges as a high-signal filter. The top 5% of dedicated, proactive builders and closers in our WhatsApp groups are invited to join real client projects and internal venture builds on a revenue-share or commission basis—allowing you to earn without upfront payroll barriers.",
  },
  {
    question: "How do you identify and select the top 5% of builders and closers?",
    answer:
      "Selection is 100% merit-based. We evaluate execution speed, code quality, communication, problem-solving in cohort sprints, and milestone completion. Builders who ship reliably and demonstrate ownership receive invitations to our paid client delivery bench.",
  },
  {
    question: "How do paid micro-tasks and client project bounties work?",
    answer:
      "When Tedora signs large enterprise and agency contracts, we break complex deliverables down into modular sprints and bite-sized milestones. These are posted as paid bounties inside our vetted WhatsApp groups for qualified members to claim, build, and deliver.",
  },
  {
    question: "How and when do members get paid via M-Pesa, Paystack, or Stripe?",
    answer:
      "Payouts are made directly upon milestone approval and client sign-off. Depending on your location and preference, funds are disbursed seamlessly through M-Pesa (for East Africa), Paystack (for pan-African accounts), or direct bank/Stripe transfers with full transparency.",
  },
  {
    question: "Which track fits me best: Engineering, Sales, Content, or Operations?",
    answer:
      "Choose the track that aligns with your primary strength: Software & AI Engineering for full-stack and automation developers; Sales & Client Outreach for deal closers and business developers; Content & Video Editing for creators and media editors; and Operations & Data Infrastructure for workflow builders and analytics specialists.",
  },
  {
    question: "Can I collaborate across multiple tracks or transition later?",
    answer:
      "Absolutely. Modern digital ventures require cross-functional teamwork. You can start in one primary track (e.g., Engineering) and collaborate with Sales or Content peers on joint bounties, or cross-train and transition as your skills evolve.",
  },
  {
    question: "What AI, full-stack, and automation tools are covered?",
    answer:
      "We work with modern production stacks including Next.js, React, Tailwind CSS, Supabase, PostgreSQL, LLM APIs (Claude, OpenAI, Gemini), and workflow automation platforms like Make/n8n. We provide vetted repo starters and architectural blueprints.",
  },
  {
    question: "Are there upfront fees or hidden charges to participate in the sprint?",
    answer:
      "No. The general onboarding sprint and community track are 100% free with zero upfront fee. We also offer optional advanced VIP acceleration tracks with direct 1-on-1 architecture reviews and mentor coaching for builders who want accelerated, intensive guidance.",
  },
];

export function SprintFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <div className="flex-none w-full h-auto relative overflow-hidden" name="MMOC 3.0 - FAQs">
      <section
        name="MMOC 3.0 - FAQs"
        className="framer-MXete place-content-center items-center gap-0 h-min flex relative overflow-hidden w-full opacity-100 px-4 sm:px-10 py-12 sm:py-20 [flex-flow:column]"
      >
        <div className="z-[2] flex-none place-content-center items-center gap-[60px] w-full max-w-[1228px] h-min flex relative overflow-hidden opacity-100 p-0 [flex-flow:column]">
          <div className="flex-none place-content-center items-center gap-4 w-full h-min flex relative overflow-hidden opacity-100 p-0 [flex-flow:column]">
            <div className="flex-none w-auto h-auto relative opacity-100">
              <div className="will-change-[var(--framer-will-change-override,transform)] place-content-center items-center gap-2.5 w-min h-min flex relative overflow-hidden bg-[color:var(--token-b5d64e1c-d37d-4055-8848-8c028ccb4878,rgb(25,22,36))] opacity-100 px-[25px] py-[9px] rounded-[40px] [flex-flow:row]">
                <div
                  className="flex-col justify-start flex flex-none whitespace-pre w-auto h-auto relative transform-none opacity-100 [outline:none] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline]"
                  data-framer-component-type="RichTextContainer"
                >
                  <p
                    dir="auto"
                    className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] [--font-selector:RlM7TWFucm9wZS1zZW1pYm9sZA==] [--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] [--framer-font-size:15px] [--framer-font-weight:600] [--framer-line-height:1em] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] [&:not(:first-child)]:mt-[var(--framer-blockquote-paragraph-spacing,var(--framer-paragraph-spacing,0))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)]"
                  >
                    <span
                      data-text-fill="true"
                      className="framer-text p-[max(0em,calc(calc(1.3em_-_var(--framer-blockquote-line-height,var(--framer-line-height,1.3em)))/2))] m-[min(0em,calc(calc(1.3em_-_var(--framer-blockquote-line-height,var(--framer-line-height,1.3em)))/-2))] bg-clip-text inline-block bg-[linear-gradient(90deg,var(--token-a929069a-7ea7-40ad-b0e3-511b9ef2472b,rgb(189,156,255))_0%,var(--token-64f5bd03-6b7a-43e3-ba7b-3a0b2b8b7a5e,rgb(242,249,254))_125%)] [-webkit-text-fill-color:transparent] [-webkit-background-clip:text]"
                    >
                      FAQ&apos;S
                    </span>
                  </p>
                </div>
              </div>
            </div>
            <div
              className="flex-col justify-start flex flex-none whitespace-normal text-center w-full max-w-full h-auto relative transform-none opacity-100 [outline:none] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline]"
              data-framer-component-type="RichTextContainer"
            >
              <h3
                className="framer-text framer-styles-preset-8mncm1 text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)] max-[809.98px]:[&:not(.rich-text-wrapper)]:[--framer-font-size:26px] max-[809.98px]:[&:not(.rich-text-wrapper)]:[--framer-text-alignment:center] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-family-bold:'Manrope','Manrope_Placeholder',sans-serif] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-open-type-features:normal] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-size:30px] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-style:normal] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-style-bold:normal] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-variation-axes:normal] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-weight:600] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-font-weight-bold:700] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-letter-spacing:-1px] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-line-height:1.3em] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-paragraph-spacing:40px] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-alignment:start] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-color:var(--token-64f5bd03-6b7a-43e3-ba7b-3a0b2b8b7a5e,#f2f9fe)] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-decoration:none] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-stroke-color:initial] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-stroke-width:initial] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-transform:none] max-[1199px]:min-[810px]:[&:not(.rich-text-wrapper)]:[--framer-text-wrap:balance] [&:not(.rich-text-wrapper)]:[--framer-font-family:'Manrope','Manrope_Placeholder',sans-serif] [&:not(.rich-text-wrapper)]:[--framer-font-family-bold:'Manrope','Manrope_Placeholder',sans-serif] [&:not(.rich-text-wrapper)]:[--framer-font-open-type-features:normal] [&:not(.rich-text-wrapper)]:[--framer-font-size:40px] [&:not(.rich-text-wrapper)]:[--framer-font-style:normal] [&:not(.rich-text-wrapper)]:[--framer-font-style-bold:normal] [&:not(.rich-text-wrapper)]:[--framer-font-variation-axes:normal] [&:not(.rich-text-wrapper)]:[--framer-font-weight:600] [&:not(.rich-text-wrapper)]:[--framer-font-weight-bold:700] [&:not(.rich-text-wrapper)]:[--framer-letter-spacing:-1px] [&:not(.rich-text-wrapper)]:[--framer-line-height:1.3em] [&:not(.rich-text-wrapper)]:[--framer-paragraph-spacing:40px] [&:not(.rich-text-wrapper)]:[--framer-text-alignment:start] [&:not(.rich-text-wrapper)]:[--framer-text-color:var(--token-64f5bd03-6b7a-43e3-ba7b-3a0b2b8b7a5e,#f2f9fe)] [&:not(.rich-text-wrapper)]:[--framer-text-decoration:none] [&:not(.rich-text-wrapper)]:[--framer-text-stroke-color:initial] [&:not(.rich-text-wrapper)]:[--framer-text-stroke-width:initial] [&:not(.rich-text-wrapper)]:[--framer-text-transform:none] [&:not(.rich-text-wrapper)]:[--framer-text-wrap:balance]"
                dir="auto"
              >
                Frequently Asked Questions
              </h3>
            </div>
          </div>
          <div className="z-[2] flex-none place-content-center items-center gap-0 w-full max-w-[810px] h-min flex relative overflow-hidden opacity-100 p-0 [flex-flow:column]">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              return (
                <div key={item.question} className="flex-none w-full h-auto relative opacity-100">
                  <div
                    className={`framer-ipoX8 framer-XL5gH framer-MXete framer-d5sYX framer-NqQBD cursor-pointer items-start gap-4 h-min flex relative overflow-visible backdrop-blur-xl transition-all duration-200 w-full opacity-100 px-4 py-6 [flex-flow:column] [place-content:flex-start_center] [--border-bottom-width:0px] [--border-color:rgba(255,255,255,0.08)] [--border-left-width:1px] [--border-right-width:0px] [--border-style:solid] [--border-top-width:1px] ${
                      isOpen
                        ? "bg-[rgba(16,42,86,0.35)] shadow-[0_4px_20px_rgba(0,0,0,0.3)]"
                        : "bg-[rgba(4,3,19,0.24)] hover:bg-[rgba(16,42,86,0.2)]"
                    }`}
                    data-border="true"
                    role="button"
                    tabIndex={0}
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(index)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleFaq(index);
                      }
                    }}
                  >
                    <div className="flex-none place-content-center items-center gap-0 w-full h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:column]">
                      <div className="flex-none items-center gap-4 sm:gap-10 w-full h-min flex relative overflow-visible opacity-100 p-0 [flex-flow:row] [place-content:center_flex-start]">
                        <div
                          className="flex-col justify-start flex flex-[1_0_0] whitespace-pre-wrap w-px h-auto relative transform-none opacity-100 [outline:none] [word-break:break-word] [word-wrap:break-word] [--framer-link-text-color:rgb(0,153,255)] [--framer-link-text-decoration:underline]"
                          data-framer-component-type="RichTextContainer"
                        >
                          <p
                            className="framer-text font-[number:var(--framer-font-weight-preview,var(--framer-blockquote-font-weight,var(--framer-font-weight,400)))] text-[color:var(--framer-blockquote-text-color,var(--framer-text-color,#000))] text-[calc(var(--framer-blockquote-font-size,var(--framer-font-size,16px))*var(--framer-font-size-scale,1))] tracking-[var(--framer-blockquote-letter-spacing,var(--framer-letter-spacing,0))] decoration-[color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] decoration-[length:var(--framer-blockquote-text-decoration-thickness,var(--framer-text-decoration-thickness,initial))] underline-offset-[length:var(--framer-blockquote-text-decoration-offset,var(--framer-text-decoration-offset,initial))] leading-[var(--framer-blockquote-line-height,var(--framer-line-height,1.2em))] bg-[color:var(--framer-blockquote-text-background-color,var(--framer-text-background-color,initial))] rounded-[var(--framer-blockquote-text-background-radius,var(--framer-text-background-radius,initial))] p-[var(--framer-blockquote-text-background-padding,var(--framer-text-background-padding,initial))] m-0 [font-family:var(--framer-font-family-preview,var(--framer-blockquote-font-family,var(--framer-font-family,Inter,Inter_Placeholder,sans-serif)))] [font-style:var(--framer-font-style-preview,var(--framer-blockquote-font-style,var(--framer-font-style,normal)))] [text-transform:var(--framer-blockquote-text-transform,var(--framer-text-transform,none))] [-webkit-text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [text-decoration-line:var(--framer-blockquote-text-decoration,var(--framer-text-decoration,initial))] [-webkit-text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [text-decoration-style:var(--framer-blockquote-text-decoration-style,var(--framer-text-decoration-style,initial))] [-webkit-text-decoration-color:var(--framer-blockquote-text-decoration-color,var(--framer-text-decoration-color,initial))] [text-decoration-skip-ink:var(--framer-blockquote-text-decoration-skip-ink,var(--framer-text-decoration-skip-ink,initial))] [text-align:var(--framer-blockquote-text-alignment,var(--framer-text-alignment,start))] [-webkit-text-stroke-width:var(--framer-text-stroke-width,initial)] [-webkit-text-stroke-color:var(--framer-text-stroke-color,initial)] [-moz-font-feature-settings:var(--framer-font-open-type-features,initial)] [-webkit-font-feature-settings:var(--framer-font-open-type-features,initial)] [font-feature-settings:var(--framer-font-open-type-features,initial)] [font-variation-settings:var(--framer-font-variation-axes-preview,var(--framer-font-variation-axes,normal))] [text-wrap:var(--framer-text-wrap-override,var(--framer-text-wrap))] [corner-shape:var(--framer-blockquote-text-background-corner-shape,var(--framer-text-background-corner-shape,initial))] supports-[not_(color:color(display-p3_1_1_1)]:text-[color:var(--framer-blockquote-text-color-rgb,var(--framer-blockquote-text-color,var(--framer-text-color-rgb,var(--framer-text-color,#000))))] supports-[not_(color:color(display-p3_1_1_1)]:[-webkit-text-stroke-color:var(--framer-text-stroke-color-rgb,var(--framer-text-stroke-color,initial))] [&:not(:first-child)]:mt-[var(--framer-blockquote-paragraph-spacing,var(--framer-paragraph-spacing,0))] supports-[background:-webkit-named-image(i))_and_(not_(contain-intrinsic-size:inherit)]:[display:var(--text-truncation-display-inline-for-safari-16,revert)] [&:not(.rich-text-wrapper)]:[--framer-font-family:'.SFNSText','SFProText-Regular','SFUIText-Regular','.SFUIText','SF_Pro_Text',sans-serif] [&:not(.rich-text-wrapper)]:[--framer-font-open-type-features:normal] [&:not(.rich-text-wrapper)]:[--framer-font-size:16px] [&:not(.rich-text-wrapper)]:[--framer-font-style:normal] [&:not(.rich-text-wrapper)]:[--framer-font-variation-axes:normal] [&:not(.rich-text-wrapper)]:[--framer-font-weight:400] [&:not(.rich-text-wrapper)]:[--framer-letter-spacing:-.02em] [&:not(.rich-text-wrapper)]:[--framer-line-height:1.6em] [&:not(.rich-text-wrapper)]:[--framer-paragraph-spacing:20px] [&:not(.rich-text-wrapper)]:[--framer-text-alignment:left] [&:not(.rich-text-wrapper)]:[--framer-text-color:var(--token-c5a22e7d-eb64-4d45-8a7e-dcb725c5dbb1,#fff)] [&:not(.rich-text-wrapper)]:[--framer-text-decoration:none] [&:not(.rich-text-wrapper)]:[--framer-text-stroke-color:initial] [&:not(.rich-text-wrapper)]:[--framer-text-stroke-width:initial] [&:not(.rich-text-wrapper)]:[--framer-text-transform:none]"
                            dir="auto"
                          >
                            {item.question}
                          </p>
                        </div>
                        <div className="flex-none w-6 h-6 relative transform-none opacity-100 flex items-center justify-center">
                          <Icon12
                            className={`inline align-baseline w-full h-full [outline:none] transition-transform duration-300 ${
                              isOpen ? "rotate-180" : "rotate-0"
                            }`}
                            width="24"
                            height="24"
                          />
                        </div>
                      </div>
                      {isOpen && (
                        <div className="w-full pt-4 mt-4 border-t border-white/10 text-left transition-all duration-300">
                          <p className="text-[15px] leading-[1.65em] font-normal text-[#f2f9fe]/90 [font-family:'Inter',sans-serif] tracking-[-0.01em]">
                            {item.answer}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="z-0 flex-none w-[776px] h-[789px] absolute bottom-[-196px] right-[-212px] opacity-50 [background:radial-gradient(50%_50%,rgb(16,42,86)_0%,rgba(0,0,0,0)_100%)]" />
        <div className="z-0 flex-none w-[694px] h-[512px] absolute top-[-26px] left-[-135px] opacity-50 [background:radial-gradient(50%_50%,rgb(16,42,86)_0%,rgba(0,0,0,0)_100%)]" />
      </section>
    </div>
  );
}
