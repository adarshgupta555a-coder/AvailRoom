"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { Container } from "../Container";
import { useLenis } from "../../hooks/useSmoothScroll";
import shared from "../landing.module.css";
import styles from "./Spaces.module.css";
import { SpacesJourney } from "./SpacesJourney";

const SPACES = [
  {
    key: "pg",
    tag: "Beds & sharing",
    title: "PG & hostels",
    body: "Sharing rooms, roommates and monthly rent for every bed — in one view.",
    image: "/landing/photos/pg-hostel-bunks.jpg",
    speed: "-0.08",
    points: [
      "Beds and sharing rooms with rent tracked per bed",
      "Add roommates to one room, each with their own invoice",
      "Meter readings turn into electricity charges automatically",
      "A deposit ledger for every bed — received, deducted, refunded",
    ],
  },
  {
    key: "flats",
    tag: "Units & leases",
    title: "Rental flats",
    body: "Price units by category, bill electricity and water, track every tenant.",
    image: "/landing/photos/rental-flats-building.jpg",
    speed: "-0.06",
    points: [
      "Category-wise pricing for every unit in a building",
      "Electricity and water as metered, fixed or manual",
      "Invoices with partial payments and shareable PDF receipts",
      "Income vs expenses and P&L for each property",
    ],
  },
  {
    key: "coliving",
    tag: "Shared living",
    title: "Co-living",
    body: "Roommates on one room, clear invoices and a deposit ledger for each.",
    image: "/landing/photos/coliving-lounge.jpg",
    speed: "-0.07",
    points: [
      "Roommates on one room with clear individual shares",
      "Self-service tenant portal for dues, invoices and receipts",
      "Deposit ledger per resident, from move-in to move-out",
      "Push notifications when rent is due or paid",
    ],
  },
  {
    key: "student",
    tag: "Batch move-ins",
    title: "Student housing",
    body: "Onboard a whole batch with the ID scanner and bulk tenant import.",
    image: "/landing/photos/student-room.jpg",
    speed: "-0.06",
    points: [
      "Bulk tenant import from JSON for a whole batch",
      "On-device ID scanner reads Aadhaar, PAN and VID cards",
      "Room categories with category-wise rent",
      "Tenant portal for invoices, payments and deposits",
    ],
  },
] as const;

const REDUCED = "(prefers-reduced-motion: reduce)";

export function Spaces() {
  const lenis = useLenis();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  /** Transform that maps the panel onto the source card (FLIP "first" frame). */
  const flipFrom = useCallback((index: number) => {
    const panel = panelRef.current;
    const card = cardRefs.current[index];
    if (!panel || !card) return "none";
    const p = panel.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const sx = c.width / p.width;
    const sy = c.height / p.height;
    return `translate3d(${c.left - p.left}px, ${c.top - p.top}px, 0) scale(${sx}, ${sy})`;
  }, []);

  // Open: grow the panel out of the clicked card.
  useLayoutEffect(() => {
    if (openIndex === null) return;
    const panel = panelRef.current;
    if (!panel) return;
    closingRef.current = false;
    if (!window.matchMedia(REDUCED).matches) {
      panel.style.transition = "none";
      panel.style.transform = flipFrom(openIndex);
      void panel.offsetWidth; // commit the first frame before animating
      panel.style.transition = "";
      panel.style.transform = "";
    }
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, [openIndex, flipFrom]);

  // While open: lock scroll, focus the close button, close on Escape.
  useEffect(() => {
    if (openIndex === null) return;
    const root = document.documentElement;
    if (lenis) lenis.stop();
    else root.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (lenis) lenis.start();
      else root.style.overflow = "";
    };
  }, [openIndex, lenis]);

  const close = useCallback(() => {
    if (openIndex === null || closingRef.current) return;
    closingRef.current = true;
    const index = openIndex;
    const finish = () => {
      setOpenIndex(null);
      triggerRefs.current[index]?.focus({ preventScroll: true });
    };
    setShown(false);
    const panel = panelRef.current;
    if (!panel || window.matchMedia(REDUCED).matches) {
      finish();
      return;
    }
    panel.style.transform = flipFrom(index);
    window.setTimeout(finish, 480);
  }, [openIndex, flipFrom]);

  const onDialogKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const focusables = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const active = openIndex === null ? null : SPACES[openIndex];

  return (
    <section id="spaces" className={styles.spaces} aria-labelledby="spaces-title">
      {/* ---------- scroll journey: gate → building → lounge → room ---------- */}
      <SpacesJourney />

      {/* ---------- clickable space cards ---------- */}
      <Container className={styles.cards}>
        <p className={styles.hint} data-reveal="up">
          Open a space to see how Avail Rent runs it.
        </p>
        <div className={styles.grid}>
          {SPACES.map((s, i) => (
            <article
              key={s.key}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={`${styles.card} ${styles[s.key]}`}
              data-reveal="up"
              data-open={openIndex === i ? "" : undefined}
              style={{ ["--i" as string]: i } as CSSProperties}
            >
              <div className={styles.media} data-speed={s.speed}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image} alt="" loading="lazy" decoding="async" />
              </div>
              <div className={styles.overlay} aria-hidden />
              <div className={styles.content}>
                <span className={styles.tag}>
                  <span className={styles.index}>{String(i + 1).padStart(2, "0")}</span>
                  {s.tag}
                </span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                <span className={styles.more} aria-hidden="true">
                  View details <span className={styles.moreArrow}>→</span>
                </span>
              </div>
              <button
                type="button"
                ref={(el) => {
                  triggerRefs.current[i] = el;
                }}
                className={styles.cardBtn}
                aria-haspopup="dialog"
                aria-label={`Open details: ${s.title}`}
                onClick={() => setOpenIndex(i)}
              />
            </article>
          ))}
        </div>
      </Container>

      {/* ---------- detail dialog ---------- */}
      {active && (
        <div
          className={styles.dialogRoot}
          data-shown={shown ? "" : undefined}
          onKeyDown={onDialogKey}
        >
          <div className={styles.backdrop} onClick={close} aria-hidden="true" />
          <div
            ref={panelRef}
            className={styles.panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="space-dialog-title"
            data-lenis-prevent
          >
            <div className={styles.panelMedia}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={active.image} alt="" />
              <span className={styles.panelTag}>{active.tag}</span>
            </div>
            <div className={styles.panelBody}>
              <h3 id="space-dialog-title">{active.title}</h3>
              <p className={styles.panelLead}>{active.body}</p>
              <ul className={styles.panelPoints}>
                {active.points.map((p, j) => (
                  <li key={p} style={{ ["--j" as string]: j } as CSSProperties}>
                    <span className={styles.check} aria-hidden="true">
                      <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                        <path
                          d="m3.5 8.5 3 3 6-7"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <div className={styles.panelActions}>
                <a
                  href="#download"
                  className={`${shared.btn} ${shared.btnPrimary}`}
                  onClick={(e) => {
                    e.preventDefault();
                    close();
                    window.setTimeout(() => {
                      if (lenis) lenis.scrollTo("#download", { offset: -80 });
                      else document.getElementById("download")?.scrollIntoView({ behavior: "smooth" });
                    }, 520);
                  }}
                >
                  Get the app <span className={shared.btnArrow}>→</span>
                </a>
                <button type="button" className={`${shared.btn} ${shared.btnSecondary}`} onClick={close}>
                  Back to spaces
                </button>
              </div>
            </div>
            <button
              ref={closeRef}
              type="button"
              className={styles.close}
              onClick={close}
              aria-label="Close details"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
