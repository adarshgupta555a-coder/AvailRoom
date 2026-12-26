"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Lenis from "lenis";

export const LenisContext = createContext<Lenis | null>(null);

export function useLenis(): Lenis | null {
  return useContext(LenisContext);
}

/**
 * Locomotive-style inertia scrolling. Disabled for reduced-motion users.
 * In-page anchor links (href="#id") are scrolled by Lenis with a header offset.
 */
export function useSmoothScroll(): Lenis | null {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const instance = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 1,
      smoothWheel: true,
      anchors: { offset: -80 },
    });

    let frame = requestAnimationFrame(function raf(time: number) {
      instance.raf(time);
      frame = requestAnimationFrame(raf);
    });
    setLenis(instance);

    return () => {
      cancelAnimationFrame(frame);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return lenis;
}
