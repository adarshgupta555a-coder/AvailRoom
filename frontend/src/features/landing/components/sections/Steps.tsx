"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { STEPS } from "../../data";
import { Container, SectionHead } from "../Container";
import shared from "../landing.module.css";
import styles from "./Steps.module.css";

const ICON = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const STEP_ICONS: ReactNode[] = [
  <svg key="0" {...ICON}>
    <circle cx="10" cy="8" r="4" />
    <path d="M3 20c.8-3.5 3.6-5.5 7-5.5 1.3 0 2.5.3 3.5.8M19 14v6M16 17h6" />
  </svg>,
  <svg key="1" {...ICON}>
    <path d="M3 21h18M5 21V9l7-5 7 5v12" />
    <path d="M10 21v-6h4v6" />
  </svg>,
  <svg key="2" {...ICON}>
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
    <circle cx="12" cy="10.5" r="2.5" />
    <path d="M8 16.5c.8-1.6 2.2-2.5 4-2.5s3.2.9 4 2.5" />
  </svg>,
  <svg key="3" {...ICON}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
    <path d="m9 11 2 2 4-4" />
  </svg>,
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function Steps() {
  const listRef = useRef<HTMLOListElement>(null);

  // Scroll-driven timeline: fills each connector segment and lights nodes.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const items = Array.from(list.querySelectorAll<HTMLElement>("[data-step]"));
    const nodes = items.map((li) => li.querySelector<HTMLElement>("[data-node]"));
    const n = items.length;
    let frame = 0;
    let running = false;

    const update = () => {
      const vh = window.innerHeight;
      const rects = nodes.map((node) => node?.getBoundingClientRect());
      const vertical = n > 1 && rects[0] && rects[1] ? Math.abs(rects[0].left - rects[1].left) < 2 : false;
      let fills: number[];
      let lit: boolean[];

      if (vertical) {
        // A scan line at 60% of the viewport walks down the list.
        const scan = vh * 0.6;
        const centers = rects.map((r) => (r ? r.top + r.height / 2 : 0));
        lit = centers.map((c) => c <= scan);
        fills = centers.map((c, i) => (i < n - 1 ? clamp01((scan - c) / (centers[i + 1] - c)) : 0));
      } else {
        const top = list.getBoundingClientRect().top;
        const p = clamp01((vh * 0.85 - top) / (vh * 0.5));
        const t = p * (n - 1);
        lit = items.map((_, i) => p > 0 && t >= i - 0.001);
        fills = items.map((_, i) => (i < n - 1 ? clamp01(t - i) : 0));
      }

      items.forEach((li, i) => {
        li.style.setProperty("--fill", fills[i].toFixed(4));
        if (lit[i]) li.setAttribute("data-lit", "");
        else li.removeAttribute("data-lit");
      });

      if (running) frame = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !running) {
          running = true;
          frame = requestAnimationFrame(update);
        } else if (!entry.isIntersecting && running) {
          running = false;
          cancelAnimationFrame(frame);
          update(); // settle final state once off-screen
        }
      },
      { rootMargin: "20% 0px 20% 0px" }
    );
    io.observe(list);
    update();

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, []);

  return (
    <section id="how" className={`${shared.section} ${styles.section}`}>
      <Container>
        <SectionHead
          eyebrow="How it works"
          title={
            <>
              Up and running in <span className={shared.gradientText}>four steps</span>
            </>
          }
          subtitle="From sign-up to your first collected rent."
        />

        <ol ref={listRef} className={styles.timeline}>
          {STEPS.map((s, i) => (
            <li key={s.title} className={styles.step} data-step>
              <span className={styles.line} aria-hidden="true">
                <span className={styles.lineFill} />
              </span>
              <span className={styles.node} data-node aria-hidden="true">
                <span className={styles.nodeNum}>{i + 1}</span>
              </span>
              <div className={styles.card} data-reveal="up" style={{ ["--i" as string]: i }}>
                <div className={styles.cardTop}>
                  <span className={styles.label}>Step {String(i + 1).padStart(2, "0")}</span>
                  <span className={styles.icon}>{STEP_ICONS[i]}</span>
                </div>
                <h3 className={styles.title}>{s.title}</h3>
                <p className={styles.body}>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
