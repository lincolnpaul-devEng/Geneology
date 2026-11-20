"use client";

import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { TedoraLogo } from "./TedoraLogo";
import { openContactModal } from "@/components/ui/demo";

interface NavItem {
  href: string;
  label: string;
}

const navLinks: NavItem[] = [
  { href: "/", label: "HOME" },
  { href: "/capabilities", label: "CAPABILITIES" },
  { href: "/blueprint", label: "BLUEPRINT" },
  { href: "/story", label: "STORY" },
  { href: "/spotlight", label: "SPOTLIGHT" },
  { href: "/philosophy", label: "PHILOSOPHY" },
  { href: "/packages", label: "PACKAGES" },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const location = useLocation();

  return (
    <header
      style={{
        background: "transparent",
        backgroundColor: "transparent",
        border: "none",
        borderBottom: "none",
        boxShadow: "none",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
      }}
      className="relative top-0 left-0 right-0 z-[999] w-full"
    >
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 md:px-14 h-20 sm:h-24 flex items-center justify-between">
        {/* Left: Free-Standing Logo (Retaining Tedora logo with no clutter/text) */}
        <Link
          to="/"
          className="flex items-center no-underline select-none transition-transform duration-300 hover:scale-105 focus:outline-none"
          aria-label="Tedora Home"
        >
          <TedoraLogo width={36} height={36} color="#ffffff" />
        </Link>

        {/* Center: Free-Floating Desktop Navigation (Explicit theme colors) */}
        <nav
          style={{ fontFamily: '"Mona Sans", sans-serif' }}
          className="hidden lg:flex items-center gap-7 xl:gap-9 2xl:gap-11 select-none"
        >
          {navLinks.map((item, index) => {
            const isActive =
              location.pathname === item.href ||
              (item.href === "/packages" && location.pathname === "/pricing");
            const isHovered = hoveredIndex === index;
            const linkColor = isActive
              ? "#d0fe16"
              : isHovered
              ? "#ffffff"
              : "rgba(255, 255, 255, 0.72)";

            return (
              <Link
                key={index}
                to={item.href}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{
                  color: linkColor,
                  fontFamily: '"Mona Sans", sans-serif',
                }}
                className={`text-[12px] xl:text-[13px] tracking-[0.14em] uppercase no-underline transition-colors duration-200 cursor-pointer ${
                  isActive ? "font-semibold" : "font-medium"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Pill Contact Button with Circular Arrow Badge & Cart Icon */}
        <div className="hidden sm:flex items-center gap-5 select-none">
          {/* Contact Pill Button matching reference */}
          <button
            onClick={() => openContactModal()}
            style={{ fontFamily: '"Mona Sans", sans-serif' }}
            className="group flex items-center h-10 pl-5 pr-1 py-1 rounded-full border border-white/40 bg-transparent transition-all duration-300 hover:border-[#d0fe16] hover:bg-white/5 cursor-pointer focus:outline-none"
          >
            <span className="text-[11px] xl:text-xs font-semibold tracking-[0.14em] text-white uppercase mr-3 transition-colors duration-200 group-hover:text-[#d0fe16]">
              CONTACT
            </span>
            <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center transition-all duration-300 group-hover:scale-105 group-hover:bg-[#d0fe16]">
              <svg
                width="13"
                height="13"
                viewBox="0 0 14 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3 11L11 3M11 3H4.5M11 3V9.5"
                  stroke="#000000"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>

          {/* Cart Icon matching reference */}
          <button
            onClick={() => openContactModal()}
            className="relative flex items-center text-white/80 hover:text-white transition-colors p-2 cursor-pointer focus:outline-none"
            aria-label="Cart"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 17 17"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M2.60593 2H0V0H4.39407L4.84288 4H16V9.93845L3.76941 12.3694L2.60593 2ZM15.5 17C14.6716 17 14 16.3284 14 15.5C14 14.6716 14.6716 14 15.5 14C16.3284 14 17 14.6716 17 15.5C17 16.3284 16.3284 17 15.5 17ZM5.5 17C4.67157 17 4 16.3284 4 15.5C4 14.6716 4 14 5.5 14C6.32843 14 7 14.6716 7 15.5C7 16.3284 6.32843 17 5.5 17Z"
                fill="currentColor"
              />
            </svg>
            <span className="text-[10px] font-bold text-white ml-1.5 leading-none">
              0
            </span>
          </button>
        </div>

        {/* Mobile Hamburger & Cart */}
        <div className="flex sm:hidden items-center gap-3">
          <button
            onClick={() => openContactModal()}
            className="relative flex items-center text-white/80 hover:text-white p-1 cursor-pointer focus:outline-none"
            aria-label="Cart"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 17 17"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M2.60593 2H0V0H4.39407L4.84288 4H16V9.93845L3.76941 12.3694L2.60593 2ZM15.5 17C14.6716 17 14 16.3284 14 15.5C14 14.6716 14.6716 14 15.5 14C16.3284 14 17 14.6716 17 15.5C17 16.3284 16.3284 17 15.5 17ZM5.5 17C4.67157 17 4 16.3284 4 15.5C4 14.6716 4 14 5.5 14C6.32843 14 7 14.6716 7 15.5C7 16.3284 6.32843 17 5.5 17Z"
                fill="currentColor"
              />
            </svg>
            <span className="text-[9px] font-bold text-white ml-1 leading-none">
              0
            </span>
          </button>

          <div
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="cursor-pointer select-none p-2 text-white"
          >
            <div className="w-6 h-6 flex flex-col justify-center items-center gap-1.5">
              <span
                className={`block w-6 h-0.5 bg-[#d0fe16] transition-transform ${
                  mobileMenuOpen ? "rotate-45 translate-y-2" : ""
                }`}
              />
              <span
                className={`block w-6 h-0.5 bg-white transition-opacity ${
                  mobileMenuOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`block w-6 h-0.5 bg-[#d0fe16] transition-transform ${
                  mobileMenuOpen ? "-rotate-45 -translate-y-2" : ""
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          style={{ fontFamily: '"Mona Sans", sans-serif' }}
          className="fixed inset-0 top-20 z-[998] bg-[#0c0d10]/95 backdrop-blur-2xl flex flex-col justify-start items-center gap-5 p-8 lg:hidden border-t border-white/10"
        >
          {navLinks.map((item, index) => {
            const isActive =
              location.pathname === item.href ||
              (item.href === "/packages" && location.pathname === "/pricing");
            return (
              <Link
                key={index}
                to={item.href}
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  color: isActive ? "#d0fe16" : "rgba(255, 255, 255, 0.8)",
                  fontFamily: '"Mona Sans", sans-serif',
                }}
                className="text-base font-bold tracking-[0.12em] uppercase no-underline transition-colors"
              >
                {item.label}
              </Link>
            );
          })}
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              openContactModal();
            }}
            style={{ fontFamily: '"Mona Sans", sans-serif' }}
            className="mt-6 flex items-center h-11 pl-6 pr-1.5 rounded-full border border-white/40 bg-transparent text-white text-xs font-semibold tracking-[0.14em] uppercase cursor-pointer"
          >
            <span className="mr-3">CONTACT</span>
            <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
              <svg
                width="13"
                height="13"
                viewBox="0 0 14 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3 11L11 3M11 3H4.5M11 3V9.5"
                  stroke="#000000"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        </div>
      )}
    </header>
  );
}
