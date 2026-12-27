"use client";

import type { CSSProperties, ReactNode } from "react";
import { Container } from "../Container";
import { APK_DOWNLOAD_HREF } from "../../data";
import shared from "../landing.module.css";
import styles from "./Hero.module.css";

const d = (n: number) => ({ ["--d" as string]: n }) as CSSProperties;

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const ICONS = {
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  id: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="9" cy="11" r="2.2" />
      <path d="M5.8 16c.6-1.5 1.8-2.3 3.2-2.3s2.6.8 3.2 2.3M14.5 10h4M14.5 13.5h3" />
    </>
  ),
  bolt: <path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9c-2.5-2.6-3.6-5.6-3.6-9S9.5 5.6 12 3Z" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  building: (
    <>
      <path d="M4 21V5l8-2v18M12 8l8 2.5V21M2.5 21h19" />
      <path d="M7.5 8h1M7.5 12h1M7.5 16h1M15.5 13h1M15.5 17h1" />
    </>
  ),
  door: (
    <>
      <path d="M6 21V4h12v17M3.5 21h17" />
      <circle cx="14.5" cy="12.5" r="1" fill="currentColor" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
    </>
  ),
};

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
      <path d="M4.2 2.6c-.3.3-.5.8-.5 1.4v16c0 .6.2 1.1.5 1.4l9-9.4-9-9.4Z" fill="#4285f4" />
      <path d="m16.3 8.6-3.1 3.4 3.1 3.4 3.6-2c1-.6 1-1.5 0-2.1l-3.6-2Z" fill="#fbbc04" />
      <path d="M13.2 12 4.2 21.4c.4.4 1 .4 1.6.1l10.5-6.1-3.1-3.4Z" fill="#ea4335" />
      <path d="M13.2 12 16.3 8.6 5.8 2.5c-.6-.4-1.2-.3-1.6.1l9 9.4Z" fill="#34a853" />
    </svg>
  );
}


function PhoneDashboard() {
  const quick = [
    { icon: ICONS.building, label: "Property" },
    { icon: ICONS.door, label: "Room" },
    { icon: ICONS.user, label: "Tenant" },
    { icon: ICONS.receipt, label: "Billing" },
  ];
  return (
    <div className={styles.phone}>
      <div className={styles.notch} />
      <div className={styles.screen}>
        <div className={styles.statusBar}>
          <span>9:41</span>
          <span className={styles.statusIcons} />
        </div>
        <div className={styles.appBar}>
          <div>
            <p className={styles.appHello}>Good morning</p>
            <p className={styles.appName}>Shanti Residency</p>
          </div>
          <span className={styles.appBell}>
            <Icon size={16}>{ICONS.bell}</Icon>
          </span>
        </div>

        <div className={styles.portfolio}>
          <p className={styles.portfolioLabel}>Collected this month</p>
          <p className={styles.portfolioValue}>₹1,84,500</p>
          <div className={styles.portfolioRow}>
            <span>
              <b>92%</b> occupied
            </span>
            <span>
              <b>₹21,300</b> pending
            </span>
          </div>
          <div className={styles.progress}>
            <span />
          </div>
        </div>

        <div className={styles.quickGrid}>
          {quick.map((q) => (
            <span key={q.label}>
              <i>
                <Icon size={14}>{q.icon}</Icon>
              </i>
              {q.label}
            </span>
          ))}
        </div>

        <div className={styles.chart}>
          <div className={styles.chartHead}>
            <p>Income vs expenses</p>
            <small>6 months</small>
          </div>
          <div className={styles.bars}>
            {[
              [58, 30],
              [72, 34],
              [64, 28],
              [86, 38],
              [78, 32],
              [94, 36],
            ].map(([inc, exp], i) => (
              <span key={i} style={{ ["--b" as string]: i }}>
                <i style={{ height: `${inc}%` }} />
                <i style={{ height: `${exp}%` }} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const FLOATS = [
  { key: "a", icon: ICONS.check, tone: "success", title: "Payment received", sub: "Room 204 · ₹8,846", speed: "-0.12" },
  { key: "b", icon: ICONS.id, tone: "brand", title: "KYC auto-filled", sub: "Aadhaar scanned", speed: "0.1" },
  { key: "c", icon: ICONS.bolt, tone: "gold", title: "112 units", sub: "Meter reading saved", speed: "-0.2" },
] as const;

export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.bg} aria-hidden>
        <span className={`${styles.orb} ${styles.orbA}`} />
        <span className={`${styles.orb} ${styles.orbB}`} />
        <span className={`${styles.orb} ${styles.orbC}`} />
        <span className={styles.grid} />
      </div>

      <Container className={styles.inner}>
        <div className={styles.copy}>
          <span className={`${styles.pill} ${styles.enter}`} style={d(0)}>
            <span className={styles.pillDot} />
            Rental management app for India
          </span>

          <h1 id="hero-title" className={styles.title}>
            <span className={styles.enter} style={d(1)}>
              Rooms, rent &amp; tenants
            </span>{" "}
            <span className={`${styles.enter} ${styles.titleAccent}`} style={d(2)}>
              <span className={shared.gradientText}>on autopilot.</span>
            </span>
          </h1>

          <p className={`${styles.subtitle} ${styles.enter}`} style={d(3)}>
            Avail Rent brings properties, meter billing, tenant KYC, invoices, payments and deposits into one simple
            app, built for PGs, hostels, rental flats and co-living.
          </p>

          <div className={`${styles.ctas} ${styles.enter}`} style={d(4)}>
            <a href="#download" className={`${shared.btn} ${shared.btnPrimary}`}>
              Get started
              <span className={shared.btnArrow} aria-hidden>
                →
              </span>
            </a>
            <a href="#features" className={`${shared.btn} ${shared.btnSecondary}`}>
              Explore features
            </a>
          </div>

          <div className={`${styles.stores} ${styles.enter}`} style={d(5)}>
            <a
              href={APK_DOWNLOAD_HREF}
              download="app-release.apk"
              className={styles.store}
              aria-label="Download Android APK (app-release.apk)"
            >
              <PlayGlyph />
              <span>
                <small>Direct Download</small>
                <b>Android APK</b>
              </span>
            </a>
          </div>

          <ul className={`${styles.trust} ${styles.enter}`} style={d(6)}>
            <li>
              <Icon size={16}>{ICONS.bolt}</Icon>
              Meter billing
            </li>
            <li>
              <Icon size={16}>{ICONS.id}</Icon>
              Aadhaar &amp; PAN scan
            </li>
            <li>
              <Icon size={16}>{ICONS.receipt}</Icon>
              PDF receipts
            </li>
          </ul>
        </div>

        <div className={styles.visual} aria-hidden>
          <div className={styles.photoLayer} data-speed="0.08">
            <div className={`${styles.photo} ${styles.enterVisual}`} style={d(2)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/photos/hero-bedroom-chennai.jpg" alt="" width={1400} height={933} fetchPriority="high" />
            </div>
          </div>

          <div className={styles.phoneLayer} data-speed="-0.04">
            <div className={styles.phoneEnter}>
              <PhoneDashboard />
            </div>
          </div>

          {FLOATS.map((f, i) => (
            <div key={f.key} className={`${styles.floatLayer} ${styles[`float_${f.key}`]}`} data-speed={f.speed}>
              <div className={styles.float} style={d(6 + i * 2)}>
                <span className={styles.floatIcon} data-tone={f.tone}>
                  <Icon size={18}>{f.icon}</Icon>
                </span>
                <span>
                  <b>{f.title}</b>
                  <small>{f.sub}</small>
                </span>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
