import { useEffect } from "react"
import Lenis from "lenis"
import "lenis/dist/lenis.css"

/**
 * Soft Lenis wheel smoothing + section reveals so the page feels staged,
 * not like scrolling a long document.
 */
export function useScrollExperience(rootSelector = ".landing-redesign-page") {
  useEffect(() => {
    const root = document.querySelector(rootSelector)
    if (!root || typeof window === "undefined") return

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let lenis: Lenis | null = null
    let rafId = 0

    if (!reduceMotion) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.1,
      })

      const raf = (time: number) => {
        lenis?.raf(time)
        rafId = requestAnimationFrame(raf)
      }
      rafId = requestAnimationFrame(raf)
    }

    const targets = Array.from(
      root.querySelectorAll<HTMLElement>(
        ".framer-XiYrj > *:not(.framer-1ylpryk):not(.framer-nrdnlu-container):not(.framer-spotlight-ticker)",
      ),
    )

    targets.forEach((el) => {
      el.classList.add("lr-scroll-reveal")
    })

    if (reduceMotion) {
      targets.forEach((el) => el.classList.add("is-inview"))
      return () => {
        targets.forEach((el) => {
          el.classList.remove("lr-scroll-reveal", "is-inview")
        })
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add("is-inview")
          io.unobserve(entry.target)
        }
      },
      { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    )

    targets.forEach((el) => io.observe(el))

    return () => {
      io.disconnect()
      if (rafId) cancelAnimationFrame(rafId)
      lenis?.destroy()
      targets.forEach((el) => {
        el.classList.remove("lr-scroll-reveal", "is-inview")
      })
    }
  }, [rootSelector])
}
