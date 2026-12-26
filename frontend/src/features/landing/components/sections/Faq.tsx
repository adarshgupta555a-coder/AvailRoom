"use client";

import { useId, useState } from "react";
import { Container, SectionHead } from "../Container";
import { FAQS, SUPPORT_EMAIL } from "../../data";
import shared from "../landing.module.css";
import styles from "./Faq.module.css";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section id="faq" className={`${shared.section} ${styles.faq}`}>
      <Container>
        <div className={styles.grid}>
          <div className={styles.aside}>
            <SectionHead
              align="left"
              eyebrow="FAQ"
              title={
                <>
                  Questions, <span className={shared.gradientText}>answered.</span>
                </>
              }
              subtitle="Quick answers to what owners ask before moving their properties onto Avail Rent."
            />

            <div className={styles.contact} data-reveal="up" style={{ ["--i" as string]: 3 }}>
              <span className={styles.contactIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path
                    d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4 3.5V17h0a2 2 0 0 1-2-2V6.5Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path d="M8.5 9.5h7M8.5 12.5h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </span>
              <div className={styles.contactBody}>
                <h3>Still have questions?</h3>
                <p>Write to us and we’ll walk you through setup.</p>
                <a className={styles.contactLink} href={`mailto:${SUPPORT_EMAIL}`}>
                  {SUPPORT_EMAIL}
                  <span className={shared.btnArrow} aria-hidden="true">
                    →
                  </span>
                </a>
              </div>
            </div>
          </div>

          <ul className={styles.list}>
            {FAQS.map((item, i) => {
              const isOpen = open === i;
              const btnId = `${baseId}-q${i}`;
              const panelId = `${baseId}-a${i}`;
              return (
                <li
                  key={item.q}
                  className={`${styles.item} ${isOpen ? styles.itemOpen : ""}`}
                  data-reveal="up"
                  style={{ ["--i" as string]: i }}
                >
                  <h3 className={styles.question}>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpen(isOpen ? null : i)}
                    >
                      <span>{item.q}</span>
                      <span className={styles.icon} aria-hidden="true" />
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className={styles.panel}
                    inert={!isOpen}
                  >
                    <div className={styles.panelInner}>
                      <p>{item.a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </Container>
    </section>
  );
}
