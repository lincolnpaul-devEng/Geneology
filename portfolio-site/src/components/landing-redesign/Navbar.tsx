"use client";

import { useEffect, useRef } from "react";
import { Link, useInRouterContext, useLocation } from "react-router-dom";
import {
  BookOpen,
  Compass,
  Cpu,
  Layers,
  LayoutGrid,
  Lightbulb,
  Spotlight,
} from "lucide-react";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { useIntake } from "@/context/IntakeContext";

export const EDITORIAL_SKY_IMAGE =
  "https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?auto=format&fit=crop&w=1600&q=85";

export const TEDORA_NAV_ITEMS = [
  { href: "/", label: "Home", Icon: LayoutGrid },
  { href: "/capabilities", label: "Capabilities", Icon: Cpu },
  { href: "/blueprint", label: "Blueprint", Icon: Compass },
  { href: "/story", label: "Story", Icon: BookOpen },
  { href: "/spotlight", label: "Spotlight", Icon: Spotlight },
  { href: "/philosophy", label: "Philosophy", Icon: Lightbulb },
  { href: "/packages", label: "Packages", Icon: Layers },
] as const;

function useSafePathname(): string {
  const inRouter = useInRouterContext();
  if (inRouter) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useLocation().pathname;
  }
  return typeof window !== "undefined" ? window.location.pathname : "/";
}

function isRouteActive(pathname: string, href: string): boolean {
  return (
    pathname === href ||
    (href === "/packages" && pathname === "/pricing") ||
    (href === "/capabilities" && pathname === "/services") ||
    (href === "/story" && pathname === "/about") ||
    (href === "/spotlight" && pathname === "/works")
  );
}

export function Navbar({ overlay = false }: { overlay?: boolean }) {
  const { isClosed } = useIntake();
  const pathname = useSafePathname();
  const activeMobileLinkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const el = activeMobileLinkRef.current;
    if (el) {
      el.scrollIntoView({ behavior: "auto", inline: "center", block: "nearest" });
    }
  }, [pathname]);

  return (
    <header
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      className={`w-full z-40 ${overlay ? "relative bg-transparent" : "relative bg-[#fdfdfd]/90 backdrop-blur-md border-b border-[#ececec]"}`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-11 pt-4 sm:pt-5 pb-3 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Tedora crest + wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 no-underline text-[#121212] shrink-0 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
          aria-label="Tedora Limited Home"
        >
          <TedoraLogo width={38} height={38} color="#121212" className="w-8 h-8 sm:w-[38px] sm:h-[38px]" />
          <span className="flex items-baseline gap-1 sm:gap-1.5">
            <strong className="text-[18px] sm:text-[19px] font-semibold tracking-[-0.04em] text-[#121212] leading-none">
              Tedora
            </strong>
            <span className="text-[14px] sm:text-[15px] font-medium tracking-[-0.02em] text-[#4a5144] leading-none">
              Limited
            </span>
          </span>
        </Link>

        {/* Center: Floating pill nav on desktop */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 h-[54px] p-1 rounded-[13px] bg-white/95 backdrop-blur-md shadow-[0_2px_10px_rgba(20,30,40,0.08)] border border-black/[0.04]"
        >
          {TEDORA_NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                to={href}
                className={`h-[44px] px-3 rounded-[10px] inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap no-underline transition-colors duration-150 ${
                  active
                    ? "bg-[#1b1b1b] text-white"
                    : "text-[#151515] hover:bg-[#f3f3ef]"
                }`}
              >
                <Icon size={14} strokeWidth={2} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Request Intake button */}
        <button
          type="button"
          onClick={() => openContactModal()}
          className="h-[42px] sm:h-[46px] px-3.5 sm:px-5 rounded-[9px] bg-white text-[#151515] text-[12.5px] sm:text-[13px] font-medium shadow-[0_2px_8px_rgba(20,30,40,0.08)] border border-black/[0.06] inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-all hover:bg-[#f5f6f2] hover:-translate-y-px active:scale-[0.97] shrink-0"
        >
          {isClosed ? "Intake Closed" : "Request Intake"}
        </button>
      </div>

      {/* Tablet & Mobile scrollable pill navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden max-w-[1440px] mx-auto px-4 sm:px-8 pb-4 flex items-center gap-1.5 overflow-x-auto snap-x"
        style={{ scrollbarWidth: "none" }}
      >
        {TEDORA_NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = isRouteActive(pathname, href);
          return (
            <Link
              key={href}
              ref={active ? activeMobileLinkRef : undefined}
              to={href}
              className={`h-10 px-3 rounded-[9px] inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap no-underline shrink-0 shadow-xs border border-black/[0.04] transition-colors active:scale-[0.97] snap-center ${
                active
                  ? "bg-[#1b1b1b] text-white"
                  : "bg-white/90 text-[#151515] hover:bg-white"
              }`}
            >
              <Icon size={13} strokeWidth={2} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export interface EditorialPageHeaderProps {
  title: string;
  subtitle: string;
}

export function EditorialPageHeader({
  title,
  subtitle,
}: EditorialPageHeaderProps) {
  return (
    <section
      className="relative w-full overflow-hidden rounded-b-[28px] sm:rounded-b-[36px] border-b border-[#e5e9df]"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(167,203,224,0.22) 0%, rgba(253,253,253,0.72) 85%, rgba(253,253,253,0.96) 100%), url('${EDITORIAL_SKY_IMAGE}')`,
        backgroundSize: "cover",
        backgroundPosition: "center center",
      }}
    >
      <Navbar overlay />
      <div className="max-w-[920px] mx-auto px-4 sm:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16 text-center">
        <h1 className="font-serif-editorial text-[38px] sm:text-[52px] lg:text-[62px] leading-[1.05] font-[450] text-[#111111]">
          {title}
        </h1>

        <p className="mt-4 max-w-[660px] mx-auto text-[15px] sm:text-[17px] leading-[1.6] text-[#3c3c3c]">
          {subtitle}
        </p>
      </div>
    </section>
  );
}
