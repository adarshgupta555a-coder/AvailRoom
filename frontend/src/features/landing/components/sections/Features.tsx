"use client";

import type { PointerEvent, ReactNode } from "react";
import { FEATURES } from "../../data";
import { Container, SectionHead } from "../Container";
import shared from "../landing.module.css";
import styles from "./Features.module.css";

type Tone = "brand" | "accent" | "gold" | "success";

const ICON_PROPS = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Visual extras keyed by FEATURES[].title (data.ts stays content-only). */
const FEATURE_META: Record<string, { tone: Tone; icon: ReactNode }> = {
  "Properties & rooms": {
    tone: "brand",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 21h18" />
        <path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16" />
        <path d="M15 9h3a2 2 0 0 1 2 2v10" />
        <path d="M9 7h2M9 11h2M9 15h2" />
      </svg>
    ),
  },
  "Automatic meter billing": {
    tone: "gold",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
      </svg>
    ),
  },
  "Instant KYC scanner": {
    tone: "success",
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="9" cy="11" r="2" />
        <path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2" />
        <path d="M14.5 10h3.5M14.5 13.5h2.5" />
      </svg>
    ),
  },
  "Invoices, payments & receipts": {
    tone: "accent",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </svg>
    ),
  },
  "Deposits & expenses": {
    tone: "brand",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  "Reports that export": {
    tone: "gold",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
};

/** Spotlight follows the pointer via CSS custom properties. */
function onPointerMove(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  el.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

/* ---------- live UI mockups (replace the old vector art) ---------- */
const ROOMS: Array<"in" | "due" | "free"> = [
  "in", "in", "due", "in", "in", "free",
  "in", "in", "in", "free", "in", "in",
];
const BARS = [
  [62, 34], [70, 40], [58, 30], [82, 44], [76, 38], [92, 46],
];

/** Floating status chip for the wide cards (same idea as the hero chips). */
const CHIPS: Record<number, { title: string; sub: string; icon: string; tone: "success" | "brand" | "accent" }> = {
  0: { title: "Room 106 is vacant", sub: "Assign a tenant in one tap", icon: "+", tone: "brand" },
  3: { title: "₹8,846 received", sub: "UPI · receipt sent to tenant", icon: "✓", tone: "success" },
  4: { title: "Refund ready", sub: "₹13,800 · Room 204 move-out", icon: "↺", tone: "accent" },
};

function FeatureArt({ index }: { index: number }) {
  switch (index) {
    case 0:
      return (
        <div className={styles.ui}>
          <div className={styles.uiHead}>
            <div>
              <small>Shanti Residency</small>
              <strong>12 rooms · 10 occupied</strong>
            </div>
            <span className={styles.pill} data-tone="success">83%</span>
          </div>
          <div className={styles.meter}><i style={{ width: "83%" }} /></div>
          <div className={styles.rooms}>
            {ROOMS.map((r, i) => (
              <span key={i} className={styles.room} data-state={r}>
                {101 + i}
              </span>
            ))}
          </div>
          <div className={styles.legend}>
            <span data-state="in">Occupied</span>
            <span data-state="due">Rent due</span>
            <span data-state="free">Vacant</span>
          </div>
        </div>
      );
    case 1:
      return (
        <div className={styles.ui}>
          <div className={styles.uiHead}>
            <div>
              <small>Room 204 · Electricity</small>
              <strong>Meter reading</strong>
            </div>
            <span className={styles.pill} data-tone="gold">Metered</span>
          </div>
          <div className={styles.reading}>
            <div><small>Previous</small><b>1,248</b></div>
            <span className={styles.arrow}>→</span>
            <div><small>Current</small><b>1,360</b></div>
          </div>
          <div className={styles.row} data-strong="">
            <span>112 units × ₹8</span>
            <b>₹896</b>
          </div>
        </div>
      );
    case 2:
      return (
        <div className={styles.ui}>
          <div className={styles.idCard}>
            <span className={styles.scan} />
            <span className={styles.avatar} />
            <div className={styles.idLines}>
              <i style={{ width: "70%" }} />
              <i style={{ width: "50%" }} />
              <i style={{ width: "60%" }} />
            </div>
          </div>
          <div className={styles.row}><span>Name</span><b>Rahul Sharma</b></div>
          <div className={styles.row}><span>Aadhaar</span><b>•••• 4821</b></div>
          <span className={styles.pill} data-tone="success">✓ Auto-filled</span>
        </div>
      );
    case 3:
      return (
        <div className={styles.ui}>
          <div className={styles.uiHead}>
            <div>
              <small>INV-2026-0412</small>
              <strong>Rahul Sharma</strong>
            </div>
            <span className={styles.pill} data-tone="success">Paid</span>
          </div>
          <div className={styles.row}><span>Room rent</span><b>₹7,500</b></div>
          <div className={styles.row}><span>Electricity</span><b>₹896</b></div>
          <div className={styles.row}><span>Water + maintenance</span><b>₹450</b></div>
          <div className={styles.row} data-strong="">
            <span>Total</span>
            <b>₹8,846</b>
          </div>
          <span className={styles.btnMini}>Share PDF receipt</span>
        </div>
      );
    case 4:
      return (
        <div className={styles.ui}>
          <div className={styles.uiHead}>
            <div>
              <small>Deposit ledger · Room 204</small>
              <strong>₹13,800 held</strong>
            </div>
            <span className={styles.pill} data-tone="brand">Ledger</span>
          </div>
          <div className={styles.row}><span>Received</span><b data-tone="success">+₹15,000</b></div>
          <div className={styles.row}><span>Deducted · repairs</span><b data-tone="accent">−₹800</b></div>
          <div className={styles.row}><span>Adjusted · unpaid rent</span><b data-tone="accent">−₹400</b></div>
          <div className={styles.row} data-strong="">
            <span>Balance</span>
            <b>₹13,800</b>
          </div>
        </div>
      );
    default:
      return (
        <div className={styles.ui}>
          <div className={styles.uiHead}>
            <div>
              <small>Income vs expenses</small>
              <strong>Net ₹1,42,300</strong>
            </div>
            <span className={styles.pill} data-tone="gold">6 months</span>
          </div>
          <div className={styles.chart}>
            {BARS.map(([a, b], i) => (
              <span key={i}>
                <i style={{ height: `${a}%` }} />
                <i style={{ height: `${b}%` }} />
              </span>
            ))}
          </div>
          <div className={styles.exports}>
            <span>PDF</span>
            <span>Excel</span>
          </div>
        </div>
      );
  }
}

export function Features() {
  return (
    <section id="features" className={`${shared.section} ${styles.section}`}>
      <Container>
        <SectionHead
          eyebrow="Features"
          title={
            <>
              Everything a rental business needs, <span className={shared.gradientText}>in one app</span>
            </>
          }
          subtitle="From the first room you add to the P&L your CA asks for: properties, tenants, utilities, billing and deposits, all connected."
        />

        <div className={styles.grid}>
          {FEATURES.map((f, i) => {
            const meta = FEATURE_META[f.title] ?? { tone: "brand" as Tone, icon: null };
            return (
              <div
                key={f.title}
                className={`${styles.cell} ${styles[`cell${i}`] ?? ""}`}
                data-reveal="up"
                style={{ ["--i" as string]: i % 3 }}
              >
                <article className={styles.card} data-tone={meta.tone} onPointerMove={onPointerMove}>
                  <div className={styles.copy}>
                    <div className={styles.cardTop}>
                      <span className={styles.iconTile}>{meta.icon}</span>
                      <span className={styles.index}>{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <h3 className={styles.title}>{f.title}</h3>
                    <p className={styles.body}>{f.body}</p>
                  </div>
                  <div className={styles.art} aria-hidden="true">
                    <FeatureArt index={i} />
                    {CHIPS[i] && (
                      <div className={styles.chip}>
                        <span className={styles.chipIcon} data-tone={CHIPS[i].tone}>
                          {CHIPS[i].icon}
                        </span>
                        <div>
                          <strong>{CHIPS[i].title}</strong>
                          <small>{CHIPS[i].sub}</small>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
