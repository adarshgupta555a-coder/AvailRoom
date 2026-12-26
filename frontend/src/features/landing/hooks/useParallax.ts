"use client";

import { useEffect } from "react";

/**
 * Parallax for `[data-speed]` elements: translates each by
 * (distance of its centre from the viewport centre) * speed.
 * Positive speed moves slower than the page, negative faster.
 * Writes a `--parallax` custom property so CSS can compose it with
 * other transforms: `transform: translate3d(0, var(--parallax, 0), 0)`.
 *
 * Updates only on scroll/resize (Lenis drives native scroll, so `scroll`
 * fires for it too), batching all layout reads before any style writes.
 */
export function useParallax() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-speed]"));
    if (!nodes.length) return;
    const speeds = nodes.map((node) => Number(node.dataset.speed) || 0);

    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const rects = nodes.map((node) => node.getBoundingClientRect());
      rects.forEach((rect, i) => {
        if (rect.bottom < -200 || rect.top > vh + 200) return;
        const offset = (rect.top + rect.height / 2 - vh / 2) * speeds[i];
        nodes[i].style.setProperty("--parallax", `${offset.toFixed(1)}px`);
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
}
