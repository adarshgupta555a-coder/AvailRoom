"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent } from "react";
import { ROLES } from "../../data";
import { Container, SectionHead } from "../Container";
import shared from "../landing.module.css";
import styles from "./Roles.module.css";

const AUTO_MS = 6000;

const FRAME_LABEL: Record<string, string> = {
  owner: "Owner dashboard",
  tenant: "Tenant portal",
  admin: "Admin console",
};

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getReduced = () => window.matchMedia(REDUCED_QUERY).matches;
const getReducedServer = () => false;

type TabState = { active: number; prev: number; dir: 1 | -1 };

/* ---------- live UI mockups (same language as the Hero phone and Features cards) ---------- */
const TENANT_INVOICES = [
  { month: "Jan 2026", amount: "₹8,846", status: "due" },
  { month: "Dec 2025", amount: "₹8,610", status: "paid" },
  { month: "Nov 2025", amount: "₹8,420", status: "paid" },
] as const;

const APPROVALS = [
  { name: "Priya Nair", place: "Lakeview PG · 18 rooms", status: "new" },
  { name: "Arjun Mehta", place: "Green Nest Flats · 9 units", status: "new" },
  { name: "Kavya Rao", place: "Scholars Hostel · 32 beds", status: "ok" },
] as const;

function RoleMock({ role }: { role: (typeof ROLES)[number]["key"] }) {
  if (role === "owner") {
    return (
      <div className={styles.mock}>
        <div className={styles.mockHead}>
          <div>
            <small>Good morning</small>
            <strong>Shanti Residency</strong>
          </div>
          <span className={styles.mockPill} data-tone="success">92% occupied</span>
        </div>
        <div className={styles.mockHero}>
          <small>Collected this month</small>
          <b>₹1,84,500</b>
          <span className={styles.mockBar}><i style={{ width: "86%" }} /></span>
        </div>
        <div className={styles.mockStats}>
          <span><small>Pending</small><b>₹21,300</b></span>
          <span><small>Overdue</small><b data-tone="accent">₹4,200</b></span>
          <span><small>Tenants</small><b>46</b></span>
        </div>
      </div>
    );
  }
  if (role === "tenant") {
    return (
      <div className={styles.mock}>
        <div className={styles.mockHead}>
          <div>
            <small>Room 204 · Shanti Residency</small>
            <strong>My invoices</strong>
          </div>
          <span className={styles.mockPill} data-tone="brand">Deposit ₹15,000</span>
        </div>
        {TENANT_INVOICES.map((inv) => (
          <div key={inv.month} className={styles.mockRow}>
            <span>{inv.month}</span>
            <b>{inv.amount}</b>
            <em data-status={inv.status}>{inv.status === "due" ? "Due" : "Paid"}</em>
          </div>
        ))}
        <span className={styles.mockBtn}>Download PDF</span>
      </div>
    );
  }
  return (
    <div className={styles.mock}>
      <div className={styles.mockHead}>
        <div>
          <small>Super admin</small>
          <strong>Owner approvals</strong>
        </div>
        <span className={styles.mockPill} data-tone="gold">2 pending</span>
      </div>
      {APPROVALS.map((a) => (
        <div key={a.name} className={styles.mockRow}>
          <span className={styles.mockWho}>
            <b>{a.name}</b>
            <small>{a.place}</small>
          </span>
          <em data-status={a.status}>{a.status === "new" ? "Review" : "Approved"}</em>
        </div>
      ))}
    </div>
  );
}

export function Roles() {
  const [{ active, prev, dir }, setTab] = useState<TabState>({ active: 0, prev: -1, dir: 1 });
  const [autoplay, setAutoplay] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, getReducedServer);

  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const go = useCallback((index: number, direction?: 1 | -1) => {
    setTab((s) =>
      s.active === index
        ? s
        : { active: index, prev: s.active, dir: direction ?? (index > s.active ? 1 : -1) }
    );
  }, []);

  // Sliding pill: measure the active tab and glide the indicator to it.
  useEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const place = () => {
      const btn = tabRefs.current[active];
      if (!btn) return;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translate3d(${btn.offsetLeft}px, 0, 0)`;
      if (!indicator.dataset.ready) {
        requestAnimationFrame(() => {
          indicator.dataset.ready = "true";
        });
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    tabRefs.current.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  }, [active]);

  // Only auto-advance while the section is on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const showProgress = autoplay && !reduced;
  const paused = hovered || focused || !inView;

  const select = (index: number, direction?: 1 | -1) => {
    setAutoplay(false);
    go(index, direction);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = ROLES.length;
    let next = -1;
    let d: 1 | -1 = 1;
    if (e.key === "ArrowRight") next = (active + 1) % n;
    else if (e.key === "ArrowLeft") {
      next = (active - 1 + n) % n;
      d = -1;
    } else if (e.key === "Home") {
      next = 0;
      d = -1;
    } else if (e.key === "End") next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    select(next, d);
    tabRefs.current[next]?.focus();
  };

  const stateOf = (i: number) => (i === active ? "enter" : i === prev ? "exit" : "idle");

  return (
    <section
      id="roles"
      ref={sectionRef}
      className={`${shared.section} ${styles.section}`}
      data-role={ROLES[active].key}
    >
      <Container>
        <SectionHead
          eyebrow="Who it's for"
          title={
            <>
              One app, <span className={shared.gradientText}>three experiences</span>
            </>
          }
          subtitle="Owners run the business, tenants serve themselves and the platform admin keeps everything in check — each with a view built for them."
        />

        <div
          className={styles.stage}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          <div className={styles.tabsWrap} data-reveal="up">
            <div
              ref={listRef}
              className={styles.tabs}
              role="tablist"
              aria-label="Choose a role"
              onKeyDown={onKeyDown}
            >
              <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />
              {ROLES.map((r, i) => {
                const selected = i === active;
                return (
                  <button
                    key={r.key}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`role-tab-${r.key}`}
                    aria-selected={selected}
                    aria-controls={`role-panel-${r.key}`}
                    tabIndex={selected ? 0 : -1}
                    className={styles.tab}
                    onClick={() => select(i)}
                  >
                    {r.label}
                    {selected && showProgress && (
                      <span className={styles.progressTrack} aria-hidden="true">
                        <span
                          key={active}
                          className={styles.progress}
                          style={{
                            animationDuration: `${AUTO_MS}ms`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                          onAnimationEnd={() => go((active + 1) % ROLES.length, 1)}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.grid} style={{ ["--dir" as string]: dir }}>
            <div className={styles.panels} data-reveal="left" style={{ ["--i" as string]: 1 }}>
              {ROLES.map((r, i) => {
                const state = stateOf(i);
                return (
                  <div
                    key={r.key}
                    role="tabpanel"
                    id={`role-panel-${r.key}`}
                    aria-labelledby={`role-tab-${r.key}`}
                    aria-hidden={state !== "enter"}
                    inert={state !== "enter"}
                    className={styles.panel}
                    data-state={state}
                    data-key={r.key}
                  >
                    <span className={styles.kicker}>For {r.label.toLowerCase()}</span>
                    <h3 className={styles.title}>{r.title}</h3>
                    <p className={styles.body}>{r.body}</p>
                    <ul className={styles.points}>
                      {r.points.map((p, j) => (
                        <li key={p} style={{ ["--j" as string]: j }}>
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
                  </div>
                );
              })}
            </div>

            <div className={styles.visual} data-reveal="right" style={{ ["--i" as string]: 2 }}>
              <div className={styles.glow} aria-hidden="true" />
              <div className={styles.device}>
                <div className={styles.deviceBar} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <strong key={active} className={styles.deviceLabel}>
                    {FRAME_LABEL[ROLES[active].key]}
                  </strong>
                </div>
                <div className={styles.screen}>
                  {ROLES.map((r, i) => {
                    const state = stateOf(i);
                    return (
                      <div
                        key={r.key}
                        role="img"
                        aria-label={`${r.label} view in the Avail Rent app`}
                        aria-hidden={state !== "enter"}
                        className={styles.shot}
                        data-state={state}
                      >
                        <RoleMock role={r.key} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
