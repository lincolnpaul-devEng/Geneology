import { Link } from "react-router-dom";
import { TedoraLogo } from "./TedoraLogo";
import { TEDORA_NAV_ITEMS } from "./Navbar";

export function FooterSection() {
  return (
    <footer
      className="w-full border-t border-[#ececec] bg-[#fdfdfd] text-[#141414]"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-12 sm:py-16 flex flex-col items-center text-center gap-7">
        {/* Brand Identity */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-3.5">
            <TedoraLogo width={44} height={44} color="#121212" />
            <div className="flex flex-col text-left">
              <span className="text-[#111111] font-semibold text-[17px] tracking-[-0.02em]">
                TEDORA LIMITED
              </span>
              <span className="font-mono-editorial text-[10px] font-medium tracking-[0.08em] uppercase text-[#627e4a]">
                Tech • Research • Growth
              </span>
            </div>
          </div>
          <p className="m-0 text-[12.5px] font-medium text-[#3c3c3c]">
            Co-Founded by Lincoln Paul &amp; Benedict Mbuvi
          </p>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-1 text-[13px] font-medium"
        >
          {TEDORA_NAV_ITEMS.map(({ href, label }) => (
            <Link
              key={href}
              to={href}
              className="inline-flex items-center min-h-[40px] px-2 py-1.5 text-[#4a4a4a] hover:text-[#111111] no-underline transition-colors"
            >
              {label}
            </Link>
          ))}
          <Link
            to="/sprint"
            className="inline-flex items-center min-h-[40px] px-2 py-1.5 text-[#5a7536] hover:text-[#3e5324] font-semibold no-underline transition-colors"
          >
            🚀 Sprint Cohort Intake
          </Link>
        </nav>

        {/* Contact links */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1 text-[12.5px] text-[#5c5c5c]">
          <a
            href="mailto:contact@tedoraltd.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center min-h-[40px] px-1.5 py-1.5 text-[#4a4a4a] hover:text-[#111111] underline-offset-4 hover:underline"
          >
            contact@tedoraltd.com
          </a>
          <span className="text-[#d0d0d0] hidden sm:inline">|</span>
          <a
            href="https://wa.me/254715996213"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center min-h-[40px] px-1.5 py-1.5 text-[#4a4a4a] hover:text-[#111111] underline-offset-4 hover:underline"
          >
            WhatsApp: +254 715 996 213/+254706353253
          </a>
        </div>

        {/* Summary & Copyright */}
        <div className="max-w-[680px] space-y-2 text-[12px] leading-relaxed text-[#6b7280]">
          <p className="m-0">
            Tedora Limited delivers mission-critical software engineering, scalable architecture, and AI automation for companies worldwide.
          </p>
          <p className="m-0 text-[#8a8a8a]">
            © 2026 Tedora Limited. All Rights Reserved. Tech • Research • Growth. Nairobi, Kenya &amp; Global Remote Delivery.
          </p>
        </div>
      </div>
    </footer>
  );
}
