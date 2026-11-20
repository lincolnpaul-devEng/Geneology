import { useEffect, useRef, useState } from "react";
import { Application } from "@splinetool/runtime";

interface HeroSplineSceneProps {
  className?: string;
}

export function HeroSplineScene({ className = "" }: HeroSplineSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let app: Application | null = null;
    let isMounted = true;

    async function init() {
      if (!canvasRef.current) return;
      try {
        app = new Application(canvasRef.current);
        await app.load("https://prod.spline.design/Hp-dyJxdOUWW0JZt/scene.splinecode");
        if (isMounted) {
          setLoaded(true);
        }
      } catch (err) {
        console.warn("[HeroSplineScene] Spline load failed or delayed:", err);
      }
    }

    init();

    return () => {
      isMounted = false;
      if (app) {
        try {
          app.dispose();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden pointer-events-auto ${className}`}
      data-animation-type="spline"
      data-spline-url="https://prod.spline.design/Hp-dyJxdOUWW0JZt/scene.splinecode"
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full object-contain transition-opacity duration-700 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 rounded-full border border-white/20 border-t-[#d0fe16] animate-spin" />
        </div>
      )}
    </div>
  );
}
