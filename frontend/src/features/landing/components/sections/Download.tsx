"use client";

import { useRef, type PointerEvent } from "react";
import Link from "next/link";
import { Container } from "../Container";
import { EARLY_ACCESS_HREF as EARLY_ACCESS } from "../../data";
import shared from "../landing.module.css";
import styles from "./Download.module.css";

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.2 2.6c-.3.3-.5.8-.5 1.4v16c0 .6.2 1.1.5 1.4l9-9.4-9-9.4Z" fill="#4285f4" />
      <path d="m16.3 8.6-3.1 3.4 3.1 3.4 3.6-2c1-.6 1-1.5 0-2.1l-3.6-2Z" fill="#fbbc04" />
      <path d="M13.2 12 4.2 21.4c.4.4 1 .4 1.6.1l10.5-6.1-3.1-3.4Z" fill="#ea4335" />
      <path d="M13.2 12 16.3 8.6 5.8 2.5c-.6-.4-1.2-.3-1.6.1l9 9.4Z" fill="#34a853" />
    </svg>
  );
}


export function Download({ consoleHref, consoleLabel }: { consoleHref: string; consoleLabel: string }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.style.setProperty("--rx", `${((0.5 - y) * 4).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((x - 0.5) * 5).toFixed(2)}deg`);
      el.dataset.hover = "";
    });
  };

  const onLeave = () => {
    const el = panelRef.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    delete el.dataset.hover;
  };

  return (
    <section id="download" className={`${shared.section} ${styles.download}`} aria-labelledby="download-title">
      <Container>
        <div className={styles.reveal} data-reveal="scale">
          <div ref={panelRef} className={styles.panel} onPointerMove={onMove} onPointerLeave={onLeave}>
            <div className={styles.spotlight} aria-hidden="true" />
            <div className={styles.gridLines} aria-hidden="true" />

            {/* decorative layers */}
            <div className={`${styles.layer} ${styles.orbA}`} data-speed="0.12" aria-hidden="true">
              <span className={styles.orb} />
            </div>
            <div className={`${styles.layer} ${styles.orbB}`} data-speed="-0.08" aria-hidden="true">
              <span className={styles.orb} />
            </div>
            <div className={`${styles.layer} ${styles.ringC}`} data-speed="0.05" aria-hidden="true">
              <span className={styles.ring} />
            </div>

            <div className={styles.content}>
              <div className={styles.copy}>
                <span className={styles.eyebrow} data-reveal="up" style={{ ["--i" as string]: 1 }}>
                  Get the app
                </span>
                <h2 id="download-title" className={styles.title} data-reveal="up" style={{ ["--i" as string]: 2 }}>
                  Ready to run your rentals from one app?
                </h2>
                <p className={styles.lead} data-reveal="up" style={{ ["--i" as string]: 3 }}>
                  Properties, tenants, meter readings, invoices and deposits in one app for owners, with a
                  self-service portal for tenants.
                </p>

                <div className={styles.stores} data-reveal="up" style={{ ["--i" as string]: 4 }}>
                  <a className={styles.store} href={EARLY_ACCESS} aria-label="Coming soon on Google Play: request early access">
                    <PlayGlyph />
                    <span>
                      <small>Coming soon on</small>
                      <b>Google Play</b>
                    </span>
                  </a>
                </div>

                <div className={styles.meta} data-reveal="up" style={{ ["--i" as string]: 5 }}>
                  <p className={styles.note}>
                    <i aria-hidden="true" />
                    Coming soon to Google Play —{" "}
                    <a href={EARLY_ACCESS}>request early access</a>
                  </p>
                  <Link href={consoleHref} className={styles.console}>
                    {consoleLabel}
                    <span className={shared.btnArrow} aria-hidden="true">
                      →
                    </span>
                  </Link>
                </div>
              </div>

              <div className={styles.phoneWrap} aria-hidden="true">
                <div className={`${styles.layer} ${styles.phoneLayer}`} data-speed="-0.1">
                  <div className={styles.phone}>
                    <div className={styles.notch} />
                    <div className={styles.screen}>
                      <div className={styles.screenHead}>
                        <span />
                        <span />
                      </div>
                      <div className={styles.balance}>
                        <small>Collected this month</small>
                        <b>₹8,846</b>
                      </div>
                      <div className={styles.bars}>
                        {[42, 64, 50, 78, 58, 92].map((h, i) => (
                          <span key={i} style={{ ["--h" as string]: `${h}%`, ["--b" as string]: i }} />
                        ))}
                      </div>
                      <div className={styles.rowItem}>
                        <i />
                        <span />
                        <em>Paid</em>
                      </div>
                      <div className={styles.rowItem}>
                        <i />
                        <span />
                        <em className={styles.due}>Due</em>
                      </div>
                    </div>
                  </div>
                </div>
                <div className={`${styles.layer} ${styles.chipLayer}`} data-speed="0.14">
                  <div className={styles.chip}>
                    <span>✓</span> Receipt shared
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
