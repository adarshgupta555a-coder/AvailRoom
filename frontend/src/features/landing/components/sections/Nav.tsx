"use client";

import { useEffect, useId, useState, useSyncExternalStore, type MouseEvent } from "react";
import { Container } from "../Container";
import { NAV_LINKS } from "../../data";
import { useLenis } from "../../hooks/useSmoothScroll";
import { moonLitPath, moonPhase, moonPhaseName } from "../../moonPhase";
import shared from "../landing.module.css";
import styles from "./Nav.module.css";

type NavProps = {
  theme: "light" | "dark" | null;
  onToggleTheme: () => void;
};

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.8 14.01c-.24.68-1.4 1.3-1.95 1.38-.51.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.47.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.96.3.15.5.22.57.35.07.12.07.72-.17 1.4Z" />
    </svg>
  );
}

/* Today's moon phase, rounded so the snapshot is stable; re-checked hourly. */
const subscribeHourly = (cb: () => void) => {
  const id = window.setInterval(cb, 3_600_000);
  return () => window.clearInterval(id);
};
const getPhase = () => Math.round(moonPhase() * 100) / 100;
const getPhaseServer = () => null;

/* Dark "seas" (maria) roughly where they sit on the real near side of the moon. */
const MARIA = [
  { cx: 9.2, cy: 8.6, r: 2.6 }, // Imbrium
  { cx: 13.6, cy: 8.9, r: 1.7 }, // Serenitatis
  { cx: 15.2, cy: 11.6, r: 2 }, // Tranquillitatis
  { cx: 18.1, cy: 9.6, r: 1.1 }, // Crisium
  { cx: 7.1, cy: 12.6, r: 2.9 }, // Procellarum
  { cx: 10.4, cy: 15.6, r: 1.6 }, // Nubium
  { cx: 15.4, cy: 15, r: 1.3 }, // Nectaris / Fecunditatis
];
const CRATERS = [
  { cx: 11.6, cy: 18.3, r: 0.75 }, // Tycho
  { cx: 8.6, cy: 11, r: 0.45 }, // Copernicus
  { cx: 5.6, cy: 9.8, r: 0.35 }, // Kepler / Aristarchus
];

/** White, realistic moon drawn in tonight's real phase (full = round, quarter = half disc, …). */
function MoonIcon({ phase }: { phase: number | null }) {
  const uid = useId().replace(/:/g, "");
  const lit = phase === null ? "M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z" : moonLitPath(phase);
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden
      style={{ filter: "drop-shadow(0 0 3px rgba(255, 250, 230, 0.45))" }}
    >
      <defs>
        <radialGradient id={`${uid}-lit`} cx="38%" cy="34%" r="70%">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="0.6" stopColor="#ece8dc" />
          <stop offset="1" stopColor="#cdc8b8" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <path d={lit} />
        </clipPath>
      </defs>
      {/* unlit side with a faint earthshine, so a new or thin moon still reads as a moon */}
      {phase !== null && (
        <circle cx="12" cy="12" r="8.5" fill="#2b2640" stroke="rgba(255, 255, 255, 0.22)" strokeWidth="0.8" />
      )}
      <path d={lit} fill={`url(#${uid}-lit)`} />
      <g clipPath={`url(#${uid}-clip)`}>
        {MARIA.map((m) => (
          <circle key={`${m.cx}-${m.cy}`} {...m} fill="#a9a493" fillOpacity="0.45" />
        ))}
        {CRATERS.map((c) => (
          <circle key={`${c.cx}-${c.cy}`} {...c} fill="#fffef8" stroke="#b3ae9e" strokeWidth="0.3" strokeOpacity="0.8" />
        ))}
      </g>
    </svg>
  );
}

export function Nav({ theme, onToggleTheme }: NavProps) {
  const lenis = useLenis();
  const phase = useSyncExternalStore(subscribeHourly, getPhase, getPhaseServer);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  // Glass after scrolling; hide on scroll down, reveal on scroll up.
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 16);
        const delta = y - lastY;
        if (Math.abs(delta) > 6) {
          setHidden(delta > 0 && y > 480);
          lastY = y;
        }
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Active-section indicator.
  useEffect(() => {
    const sections = NAV_LINKS.map((l) => document.getElementById(l.href.slice(1))).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (!sections.length || !("IntersectionObserver" in window)) return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => visible.set(e.target.id, e.isIntersecting));
        const current = sections.find((s) => visible.get(s.id));
        setActive(current ? `#${current.id}` : null);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  // Lock scroll while the mobile sheet is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    if (lenis) lenis.stop();
    else root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 900 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      if (lenis) lenis.start();
      else root.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, lenis]);

  const isDark = theme === "dark";
  const close = () => setOpen(false);

  // Sheet links: Lenis is stopped while the sheet is open, so scroll with force.
  const goTo = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setOpen(false);
    requestAnimationFrame(() => {
      if (lenis) lenis.scrollTo(href, { offset: -80, force: true });
      else document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
    });
  };

  return (
    <>
      <header
        className={styles.header}
        data-scrolled={scrolled || open ? "" : undefined}
        data-hidden={hidden && !open ? "" : undefined}
      >
        <Container className={styles.inner}>
          <a href="#top" className={styles.brand} aria-label="Avail Rent home" onClick={close}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/avail_rent_logo.svg" alt="" width={36} height={36} />
            <span className={styles.wordmark}>
              Avail<b>Rent</b>
            </span>
          </a>

          <nav className={styles.links} aria-label="Primary">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className={styles.link}
                aria-current={active === l.href ? "true" : undefined}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.themeBtn}
              onClick={onToggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={phase === null ? undefined : `${moonPhaseName(phase)} tonight`}
              data-dark={isDark ? "" : undefined}
            >
              <span className={styles.sun}>
                <SunIcon />
              </span>
              <span className={styles.moon}>
                <MoonIcon phase={phase} />
              </span>
            </button>
            <a
              href="https://wa.me/919173074442"
              target="_blank"
              rel="noopener noreferrer"
              className={`${shared.btn} ${shared.btnSecondary} ${styles.cta} ${styles.desktopOnly}`}
              aria-label="Chat on WhatsApp (+91 9173074442)"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
            <a href="#download" className={`${shared.btn} ${shared.btnPrimary} ${styles.cta} ${styles.desktopOnly}`}>
              Get the app
            </a>
            <button
              type="button"
              className={styles.burger}
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="landing-mobile-menu"
              data-open={open ? "" : undefined}
            >
              <span />
              <span />
            </button>
          </div>
        </Container>
      </header>

      <div
        id="landing-mobile-menu"
        className={styles.sheet}
        data-open={open ? "" : undefined}
        aria-hidden={!open}
        inert={!open}
      >
        <Container className={styles.sheetInner}>
          <nav className={styles.sheetLinks} aria-label="Mobile">
            {NAV_LINKS.map((l, i) => (
              <a
                key={l.href}
                href={l.href}
                onClick={(e) => goTo(e, l.href)}
                style={{ ["--i" as string]: i }}
                aria-current={active === l.href ? "true" : undefined}
              >
                <small>{String(i + 1).padStart(2, "0")}</small>
                {l.label}
              </a>
            ))}
          </nav>
          <div className={styles.sheetActions} style={{ ["--i" as string]: NAV_LINKS.length }}>
            <a
              href="https://wa.me/919173074442"
              target="_blank"
              rel="noopener noreferrer"
              onClick={close}
              className={`${shared.btn} ${shared.btnSecondary}`}
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
            <a href="#download" onClick={(e) => goTo(e, "#download")} className={`${shared.btn} ${shared.btnPrimary}`}>
              Get the app
            </a>
          </div>
        </Container>
      </div>
    </>
  );
}
