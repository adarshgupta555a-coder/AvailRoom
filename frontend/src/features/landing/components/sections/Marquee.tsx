"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Container } from "../Container";
import { MARQUEE_ITEMS } from "../../data";
import { useLenis } from "../../hooks/useSmoothScroll";
import styles from "./Marquee.module.css";

const P = (d: string) => <path d={d} />;

// One small line icon per module; unknown items fall back to a sparkle.
const ICONS: Record<string, ReactNode> = {
  "Properties & rooms": P("M4 21V5l8-2v18M12 8l8 2.5V21M2.5 21h19"),
  "Room categories": P("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"),
  "Meter readings": P("M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z"),
  "Smart invoices": P("M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6M9 16h3"),
  "Aadhaar & PAN scan": P("M3 5h18v14H3zM7 10h4M7 14h6M15 9.5h2.5v5H15z"),
  "Payments & receipts": P("M2.5 6.5h19v11h-19zM2.5 10h19M6 14.5h3"),
  "Security deposits": P("M12 2.5 4 6v6c0 4.5 3.4 8.3 8 9.5 4.6-1.2 8-5 8-9.5V6l-8-3.5ZM8.5 12l2.5 2.5 4.5-4.5"),
  Expenses: P("M12 3v18M16.5 7.5C16 6 14.3 5 12 5 9.5 5 7.5 6.3 7.5 8.3c0 4.5 9 2.5 9 7 0 2-2 3.4-4.5 3.4-2.4 0-4.2-1-4.7-2.8"),
  "P&L reports": P("M4 20V10M10 20V4M16 20v-7M22 20H2"),
  "Excel & PDF exports": P("M14 3H6v18h12V7l-4-4ZM14 3v4h4M12 11v6M9 14l3 3 3-3"),
  "Tenant portal": P("M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"),
  "Push notifications": P("M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0"),
  "Bulk tenant import": P("M12 3v12M7 10l5 5 5-5M4 17v3.5h16V17"),
  "Role-based access": P("M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3"),
};
const SPARKLE = P("M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6");

const half = Math.ceil(MARQUEE_ITEMS.length / 2);
const ROWS = [MARQUEE_ITEMS.slice(0, half), MARQUEE_ITEMS.slice(half)];

function Row({ items, reverse, index }: { items: readonly string[]; reverse?: boolean; index: number }) {
  // Four copies (two per half) so a -50% translate loops seamlessly on wide screens.
  const loop = [...items, ...items, ...items, ...items];
  return (
    <div className={styles.row} data-reverse={reverse ? "" : undefined}>
      <div className={styles.track} data-marquee-track>
        {loop.map((item, i) => (
          <span key={`${index}-${i}`} className={styles.item} aria-hidden={i >= items.length || undefined}>
            <i className={styles.icon}>
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                {ICONS[item] ?? SPARKLE}
              </svg>
            </i>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Marquee() {
  const lenis = useLenis();
  const rootRef = useRef<HTMLDivElement>(null);

  // Nudge marquee speed with scroll velocity, easing back to 1x.
  useEffect(() => {
    const root = rootRef.current;
    if (!lenis || !root) return;
    const animations = Array.from(root.querySelectorAll<HTMLElement>("[data-marquee-track]")).flatMap((el) =>
      el.getAnimations()
    );
    if (!animations.length) return;
    let target = 1;
    let rate = 1;
    let frame = 0;
    // Tick only while the rate is away from 1x; scrolling restarts it.
    const tick = () => {
      rate += (target - rate) * 0.08;
      target += (1 - target) * 0.06;
      const settled = Math.abs(rate - 1) < 0.01 && Math.abs(target - 1) < 0.01;
      if (settled) rate = target = 1;
      animations.forEach((a) => {
        a.playbackRate = rate;
      });
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const off = lenis.on("scroll", ({ velocity }) => {
      target = 1 + Math.min(Math.abs(velocity) / 6, 4);
      if (!frame) frame = requestAnimationFrame(tick);
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
      animations.forEach((a) => {
        a.playbackRate = 1;
      });
    };
  }, [lenis]);

  return (
    <section className={styles.marquee} aria-label="Everything Avail Rent covers">
      <Container>
        <div ref={rootRef} className={styles.rows} data-reveal="blur">
          {ROWS.map((items, i) => (
            <Row key={i} index={i} items={items} reverse={i === 1} />
          ))}
        </div>
      </Container>
    </section>
  );
}
