"use client";

import * as React from "react";
import { useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
} from "framer-motion";

export interface HoverLinkPreviewProps {
  href: string;
  previewImage?: string;
  imageAlt?: string;
  className?: string;
  children: React.ReactNode;
}

const HoverLinkPreview: React.FC<HoverLinkPreviewProps> = ({
  href,
  previewImage,
  imageAlt = "Link preview",
  className = "relative inline-block cursor-pointer text-blue-500 hover:text-blue-400 underline underline-offset-2 transition-colors",
  children,
}) => {
  const [showPreview, setShowPreview] = useState(false);
  const prevX = useRef<number | null>(null);

  // Motion values for smooth animation
  const motionTop = useMotionValue(0);
  const motionLeft = useMotionValue(0);
  const motionRotate = useMotionValue(0);

  // Springs for natural movement
  const springTop = useSpring(motionTop, { stiffness: 300, damping: 30 });
  const springLeft = useSpring(motionLeft, { stiffness: 300, damping: 30 });
  const springRotate = useSpring(motionRotate, { stiffness: 300, damping: 20 });

  // Resolve preview image or fallback
  const resolvedImage =
    previewImage ||
    (() => {
      try {
        const u = new URL(href);
        if (u.hostname.includes("google.com")) {
          return "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?auto=format&fit=crop&w=600&q=80";
        }
        if (u.hostname.includes("youtube.com") || u.hostname.includes("youtu.be")) {
          return "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=600&q=80";
        }
        if (u.hostname.includes("twitter.com") || u.hostname.includes("x.com")) {
          return "https://images.unsplash.com/photo-1611605698335-8b1569810432?auto=format&fit=crop&w=600&q=80";
        }
        return `https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80`;
      } catch {
        return "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80";
      }
    })();

  // Handlers
  const handleMouseEnter = () => {
    setShowPreview(true);
    prevX.current = null;
  };

  const handleMouseLeave = () => {
    setShowPreview(false);
    prevX.current = null;
    motionRotate.set(0);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const PREVIEW_WIDTH = 192;
    const PREVIEW_HEIGHT = 112;
    const OFFSET_Y = 40;

    // Position the preview
    motionTop.set(e.clientY - PREVIEW_HEIGHT - OFFSET_Y);
    motionLeft.set(e.clientX - PREVIEW_WIDTH / 2);

    // Calculate tilt based on horizontal movement
    if (prevX.current !== null) {
      const deltaX = e.clientX - prevX.current;
      const newRotate = Math.max(-15, Math.min(15, deltaX * 1.2));
      motionRotate.set(newRotate);
    }
    prevX.current = e.clientX;
  };

  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
      >
        {children}
      </a>

      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: -10, rotate: 0 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -10, rotate: 0 }}
            style={{
              position: "fixed",
              top: springTop,
              left: springLeft,
              rotate: springRotate,
              zIndex: 9999,
              pointerEvents: "none",
            }}
          >
            <div className="bg-slate-900/95 dark:bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl p-2 min-w-[180px] max-w-xs backdrop-blur-md">
              <img
                src={resolvedImage}
                alt={imageAlt}
                draggable={false}
                className="w-48 h-28 object-cover rounded-md shadow-inner"
              />
              <div className="mt-1 px-1 flex items-center justify-between text-[10px] text-slate-400">
                <span className="truncate max-w-[140px]">
                  {(() => {
                    try {
                      return new URL(href).hostname.replace(/^www\./, "");
                    } catch {
                      return href;
                    }
                  })()}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-slate-500 font-mono">
                  Preview
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export { HoverLinkPreview };
