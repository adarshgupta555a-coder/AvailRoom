"use client";

import { useEffect, useRef } from "react";
import shared from "../landing.module.css";
import styles from "./SpacesJourney.module.css";

const REDUCED = "(prefers-reduced-motion: reduce)";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Eased 0..1 ramp between two progress points (smoothstep). */
const ramp = (from: number, to: number, p: number) => {
  const t = clamp01((p - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Fades in over [a, b], holds, fades out over [c, d]. */
const window4 = (a: number, b: number, c: number, d: number, p: number) =>
  Math.min(ramp(a, b, p), 1 - ramp(c, d, p));

const SCENES = [
  { n: "01", title: "The building", body: "Rooms, units and categories" },
  { n: "02", title: "Shared spaces", body: "Roommates, utilities, meter billing" },
  { n: "03", title: "Your room", body: "Rent, invoices, deposit ledger" },
] as const;

/**
 * Scroll journey for the Spaces intro: entry gate → building → shared lounge
 * → room → headline. One pinned stage; progress is mapped to a handful of
 * CSS custom properties so the browser only animates transform/opacity.
 */
export function SpacesJourney() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia(REDUCED).matches) return;
    let frame = 0;
    let running = false;
    let lastP = -1;
    let lastStep = "";

    const update = () => {
      const rect = el.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      const p = travel > 0 ? clamp01(-rect.top / travel) : 1;
      if (Math.abs(p - lastP) > 0.0005) {
        lastP = p;
        const vars: Record<string, number> = {
          "--g": ramp(0.02, 0.2, p), // gate opens
          "--gx": ramp(0.14, 0.26, p), // gate leaves the frame
          "--z1": ramp(0.08, 0.5, p), // zoom into the facade
          "--a2": ramp(0.42, 0.52, p), // lounge fades in
          "--z2": ramp(0.44, 0.74, p),
          "--a3": ramp(0.68, 0.78, p), // room fades in
          "--z3": ramp(0.7, 1, p),
          "--c1": window4(0.22, 0.28, 0.4, 0.46, p),
          "--c2": window4(0.5, 0.56, 0.66, 0.71, p),
          "--c3": window4(0.76, 0.81, 0.86, 0.9, p),
          "--h": ramp(0.88, 0.97, p), // headline
          "--intro": 1 - ramp(0.02, 0.1, p), // eyebrow + cue
        };
        for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v.toFixed(4));
        const step = p < 0.2 ? "0" : p < 0.47 ? "1" : p < 0.73 ? "2" : p < 0.9 ? "3" : "4";
        if (step !== lastStep) {
          lastStep = step;
          el.dataset.step = step;
        }
      }
      if (running) frame = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) {
        running = true;
        frame = requestAnimationFrame(update);
      } else if (!entry.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(frame);
        update();
      }
    });
    io.observe(el);
    update();
    return () => {
      running = false;
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.journey} data-step="0">
      <div className={styles.stage}>
        {/* scenes */}
        <div className={`${styles.scene} ${styles.sceneBuilding}`} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/photos/rental-flats-building.jpg" alt="" loading="lazy" decoding="async" />
        </div>
        <div className={`${styles.scene} ${styles.sceneLounge}`} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/photos/coliving-lounge.jpg" alt="" loading="lazy" decoding="async" />
        </div>
        <div className={`${styles.scene} ${styles.sceneRoom}`} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/photos/hero-bedroom-chennai.jpg" alt="" loading="lazy" decoding="async" />
        </div>
        <div className={styles.shade} aria-hidden="true" />

        {/* entry gate */}
        <div className={styles.gate} aria-hidden="true">
          <div className={styles.gateFrame}>
            <span className={`${styles.pillar} ${styles.pillarL}`} />
            <span className={`${styles.pillar} ${styles.pillarR}`} />
            <div className={styles.arch}>
              <span className={styles.plate}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/avail_rent_logo.svg" alt="" width={22} height={22} />
                Avail Rent
              </span>
            </div>
            <div className={styles.leaves}>
              <span className={`${styles.leaf} ${styles.leafL}`} />
              <span className={`${styles.leaf} ${styles.leafR}`} />
            </div>
          </div>
        </div>

        {/* opening copy */}
        <div className={styles.opening} aria-hidden="true">
          <span className={`${shared.eyebrow} ${styles.eyebrowLight}`}>Spaces</span>
          <p className={styles.cue}>
            Scroll to enter <span>↓</span>
          </p>
        </div>

        {/* scene captions */}
        <div className={styles.captions} aria-hidden="true">
          {SCENES.map((s, i) => (
            <div key={s.n} className={styles.caption} style={{ opacity: `var(--c${i + 1}, 0)` }}>
              <b>{s.n}</b>
              <span>
                <strong>{s.title}</strong>
                {s.body}
              </span>
            </div>
          ))}
        </div>

        {/* progress */}
        <ol className={styles.steps} aria-hidden="true">
          {SCENES.map((s, i) => (
            <li key={s.n} data-i={i + 1}>
              <span>{s.title}</span>
            </li>
          ))}
        </ol>

        {/* headline */}
        <div className={styles.headline}>
          <span className={`${shared.eyebrow} ${styles.eyebrowLight}`}>Spaces</span>
          <h2 id="spaces-title">
            Built for <span className={styles.accentText}>every kind</span> of rental
          </h2>
          <p>
            Whether you run one PG or a portfolio of flats, Avail Rent fits the way your property actually
            works.
          </p>
        </div>
      </div>
    </div>
  );
}
