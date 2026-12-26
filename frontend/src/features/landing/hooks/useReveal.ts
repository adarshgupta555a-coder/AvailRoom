"use client";

import { useEffect } from "react";

/**
 * Adds `data-revealed` to every `[data-reveal]` element once it enters the
 * viewport. Variants (up | left | right | scale | blur) and stagger (`--i`)
 * are styled in landing.module.css. Re-scans when `deps` change so content
 * that mounts later (tabs, theme swaps) is picked up.
 */
export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-revealed])")
    );
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.setAttribute("data-revealed", ""));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-revealed", "");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
