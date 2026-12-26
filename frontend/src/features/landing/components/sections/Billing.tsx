"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Container } from "../Container";
import { FACTS, INVOICE_LINES } from "../../data";
import shared from "../landing.module.css";
import styles from "./Billing.module.css";

/** Sample invoice total — sum of INVOICE_LINES (7,500 + 896 + 150 + 300). */
const INVOICE_TOTAL = 8846;
const inr = new Intl.NumberFormat("en-IN");

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Fires once when the element scrolls into view (IntersectionObserver). */
function useInViewOnce<T extends Element>(ref: RefObject<T | null>, threshold = 0.35) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // Reduced motion: no reveal choreography, show the final state straight away.
    if (typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
      const t = window.setTimeout(() => setInView(true), 0);
      return () => window.clearTimeout(t);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return inView;
}

/** Wall-clock count-up (setInterval + Date.now), eased out. */
function useCountUp(target: number, active: boolean, duration = 1400, delay = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    let timer = 0;
    const kickoff = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setValue(target);
        return;
      }
      const start = Date.now();
      timer = window.setInterval(() => {
        const t = Math.min((Date.now() - start) / duration, 1);
        setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t >= 1) window.clearInterval(timer);
      }, 16);
    }, delay);
    return () => {
      window.clearTimeout(kickoff);
      window.clearInterval(timer);
    };
  }, [active, target, duration, delay]);
  return value;
}

function Stat({
  value,
  suffix,
  label,
  index,
  active,
}: {
  value: number;
  suffix: string;
  label: string;
  index: number;
  active: boolean;
}) {
  const n = useCountUp(value, active, 1200, index * 120);
  return (
    <div className={styles.stat} data-reveal="up" style={{ ["--i" as string]: index + 3 }}>
      <strong className={styles.statValue}>
        <span data-count={value}>{n}</span>
        {suffix && <em>{suffix}</em>}
      </strong>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

type Phase = 0 | 1 | 2 | 3 | 4;

export function Billing() {
  const factsRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const factsActive = useInViewOnce(factsRef, 0.3);
  const cardActive = useInViewOnce(cardRef, 0.35);
  const [phase, setPhase] = useState<Phase>(0);

  // Invoice timeline: 1 reading chip → 2 line items → 3 total counts → 4 PAID.
  useEffect(() => {
    if (!cardActive) return;
    const reduced = prefersReducedMotion();
    const steps: Array<[Phase, number]> = reduced
      ? [[4, 0]]
      : [
          [1, 150],
          [2, 950],
          [3, 1900],
          [4, 3500],
        ];
    const timers = steps.map(([p, ms]) => window.setTimeout(() => setPhase(p), ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [cardActive]);

  const total = useCountUp(INVOICE_TOTAL, phase >= 3, 1300);
  const paid = phase >= 4;

  return (
    <section className={`${shared.section} ${styles.billing}`} aria-labelledby="billing-title">
      <Container>
        <div className={styles.grid}>
          <div className={styles.copy}>
            <span className={shared.eyebrow} data-reveal="up">
              Billing
            </span>
            <h2 id="billing-title" className={styles.title} data-reveal="up" style={{ ["--i" as string]: 1 }}>
              Readings in, <span className={`${shared.gradientText} ${styles.nowrap}`}>invoice out.</span>
            </h2>
            <p className={styles.lead} data-reveal="up" style={{ ["--i" as string]: 2 }}>
              Record a meter reading and Avail Rent computes the utility charge from the property&apos;s rate
              history, adds rent and extras, and prepares the invoice. Collect partial or full payments and share
              the receipt as a PDF.
            </p>

            <div className={styles.facts} ref={factsRef}>
              {FACTS.map((f, i) => (
                <Stat key={f.label} {...f} index={i} active={factsActive} />
              ))}
            </div>
          </div>

          <div className={styles.visual}>
            <div className={styles.glow} aria-hidden="true" />
            <div className={styles.parallax} data-speed="-0.06">
              <div
                ref={cardRef}
                className={styles.card}
                data-reveal="scale"
                data-phase={phase}
                role="img"
                aria-label={`Sample invoice for Room 204: four line items totalling ₹${inr.format(
                  INVOICE_TOTAL
                )}, marked paid`}
              >
                <div className={styles.head}>
                  <div>
                    <small>Invoice · INV-2026-0412</small>
                    <b>Rahul Sharma</b>
                  </div>
                  <span className={`${styles.status} ${paid ? styles.statusPaid : ""}`}>
                    <i aria-hidden="true" />
                    {paid ? "Paid" : "Issued"}
                  </span>
                </div>

                <div className={styles.reading}>
                  <span className={styles.readingIcon} aria-hidden="true">
                    ⚡
                  </span>
                  <span className={styles.readingText}>
                    <small>Meter reading · 1,248 → 1,360</small>
                    <b>112 units · ₹8/unit</b>
                  </span>
                  <span className={styles.readingArrow} aria-hidden="true">
                    ↓
                  </span>
                </div>

                <ul className={styles.lines}>
                  {INVOICE_LINES.map((l, i) => (
                    <li
                      key={l.label}
                      className={i === 1 ? styles.lineMeter : undefined}
                      style={{ ["--li" as string]: i }}
                    >
                      <span>{l.label}</span>
                      <b>{l.amount}</b>
                    </li>
                  ))}
                </ul>

                <div className={styles.total}>
                  <span>Total due</span>
                  <b>
                    ₹<span data-total>{inr.format(total)}</span>
                  </b>
                </div>

                <div className={styles.foot}>
                  <div className={styles.footMeta}>
                    <span className={styles.pdf}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 13h6M9 17h4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      Share PDF
                    </span>
                    <small className={styles.paidVia}>{paid ? "Paid via UPI · receipt sent" : "Due 05 Jan"}</small>
                  </div>
                  <div className={styles.stampSlot}>
                    <span className={styles.stamp}>Paid</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
